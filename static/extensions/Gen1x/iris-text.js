/*
Iris Text by Gen1x - 2026

Code inspiration:
- Animated Text (PenguinMod version)
- Tween Extension by JeremyGamer13
Special thanks to SharkPool for helping me find bugs!
Supports both PenguinMod (fully) and NitroBolt (mostly)

ElectricFuzzball was here.
- Added newline and tab crap, as well as escaping with double backslashes.

Enjoy!! :D
*/

(function (Scratch) {
  "use strict";

  if (!Scratch.extensions.unsandboxed) {
    throw new Error("Iris Text must run unsandboxed!");
  }

  const vm = Scratch.vm;
  const runtime = vm.runtime;
  const renderer = runtime.renderer;

  let rendererMaxTextureSize = 0;
  let rendererMaxTextureGl = null;

  function refreshRendererMaxTextureSize() {
    const gl = renderer.gl;
    if (!gl || gl === rendererMaxTextureGl || gl.isContextLost())
      return rendererMaxTextureSize;
    rendererMaxTextureGl = gl;
    rendererMaxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0;
    return rendererMaxTextureSize;
  }

  refreshRendererMaxTextureSize();

  const stateKey = "irisText";
  const defaultText = "Hello world!";
  let globalImageDictionary = {};
  const imageCharacterCache = new Map();
  const imageCharacterTokens = new Map();
  const imageTokenRegistry = new Map();
  const globalImageSizes = new Map();
  let globalDefaultImageSize = 100;
  let globalImageSmoothing = true;
  const imageSizeMin = 1;
  const imageSizeMax = 1000;
  const imageMarkupRe = /(\\*)\{(?:([^{}]+)\})?/g;

  function imageReferenceParts(value) {
    const separator = value.indexOf(":");
    if (separator < 1 || separator === value.length - 1) return null;
    return {
      targetName: value.slice(0, separator).trim(),
      costumeName: value.slice(separator + 1).trim(),
    };
  }

  function requestImageCharacter(reference) {
    let entry = imageCharacterCache.get(reference);
    if (entry) return entry;
    entry = {
      canvas: null,
      width: 1,
      height: 1,
      pending: true,
      shapes: new Map(),
    };
    imageCharacterCache.set(reference, entry);
    const parts = imageReferenceParts(reference);
    const costume =
      parts && findCostumeByRef(parts.targetName, parts.costumeName);
    if (!costume) {
      entry.pending = false;
      return entry;
    }
    const fromSkin = rasterizeCostumeFromSkin(
      costume,
      parts.targetName,
      globalImageSmoothing
    );
    if (fromSkin && costume.dataFormat !== "svg") {
      Object.assign(entry, fromSkin);
      entry.pending = false;
      return entry;
    }
    rasterizeCostumeToCanvas(
      costume,
      parts.targetName,
      globalImageSmoothing
    ).then((result) => {
      entry.pending = false;
      if (result) Object.assign(entry, result);
      entry.shapes.clear();
      for (const target of runtime.targets || []) {
        const state = target.getCustomState(stateKey);
        if (state && state.visible && state.rawText.indexOf("{") !== -1) {
          state.shapeKey = null;
          state.layout = null;
          schedulePaint(target, state);
        }
      }
    });
    return entry;
  }

  function clampImagePercent(value) {
    if (Number.isNaN(value)) return 100;
    return Math.min(imageSizeMax, Math.max(imageSizeMin, value));
  }

  function parseImageSizeInput(value) {
    const text = Scratch.Cast.toString(value).trim().replace(/%$/, "").trim();
    if (!text || text.toLowerCase() === "default") return null;
    const number = Number(text);
    return Number.isNaN(number) ? null : Math.round(clampImagePercent(number));
  }

  function parseImageMarkupContent(content) {
    if (Object.prototype.hasOwnProperty.call(globalImageDictionary, content))
      return { name: content, size: null };
    const separator = content.lastIndexOf("=");
    if (separator < 1) return null;
    const name = content.slice(0, separator);
    if (!Object.prototype.hasOwnProperty.call(globalImageDictionary, name))
      return null;
    return { name, size: parseImageSizeInput(content.slice(separator + 1)) };
  }

  function imageTokenForMarkup(name, size) {
    if (!Object.prototype.hasOwnProperty.call(globalImageDictionary, name))
      return null;
    const key = size === null ? name : name + "\u0000" + size;
    let token = imageTokenRegistry.get(key);
    if (token === undefined) {
      if (imageTokenRegistry.size >= 6400) return null;
      token = String.fromCharCode(0xe000 + imageTokenRegistry.size);
      imageTokenRegistry.set(key, token);
    }
    imageCharacterTokens.set(token, {
      name,
      reference: globalImageDictionary[name],
      size,
    });
    requestImageCharacter(globalImageDictionary[name]);
    return token;
  }

  function imageScaledSize(size, info) {
    let percent = info.size;
    if (percent === null)
      percent = globalImageSizes.has(info.name)
        ? globalImageSizes.get(info.name)
        : globalDefaultImageSize;
    return percent === 100 ? size : (size * percent) / 100;
  }

  function refreshImageTexts() {
    for (const target of runtime.targets || []) {
      const state = target.getCustomState(stateKey);
      if (!state || !state.visible) continue;
      if (
        state.rawText.indexOf("{") === -1 &&
        !(state.typingFullRaw && state.typingFullRaw.indexOf("{") !== -1)
      )
        continue;
      state.shapeKey = null;
      state.layout = null;
      schedulePaint(target, state);
    }
  }

  function refreshImageCharacterCache() {
    for (const reference of new Set(Object.values(globalImageDictionary))) {
      imageCharacterCache.delete(reference);
      requestImageCharacter(reference);
    }
    refreshImageTexts();
  }

  function prepareImageMarkup(text) {
    if (text.indexOf("{") === -1) return text;
    return text.replace(imageMarkupRe, (whole, backslashes, content) => {
      const kept = "\\".repeat(Math.floor(backslashes.length / 2));
      const markup = whole.slice(backslashes.length);
      if (backslashes.length % 2 === 1 || content === undefined)
        return kept + markup;
      const parsed = parseImageMarkupContent(content);
      const token = parsed && imageTokenForMarkup(parsed.name, parsed.size);
      return token ? kept + token : kept + markup;
    });
  }

  const perf = {
    enabled: false,
    stats: new Map(),
  };

  function perfStart() {
    return perf.enabled ? performance.now() : 0;
  }

  function perfRecord(name, elapsed) {
    if (!perf.enabled) return;
    let entry = perf.stats.get(name);
    if (!entry) {
      entry = {
        count: 0,
        total: 0,
        max: 0,
      };
      perf.stats.set(name, entry);
    }
    entry.count++;
    entry.total += elapsed;
    if (elapsed > entry.max) entry.max = elapsed;
  }

  function perfEnd(name, startTime) {
    if (!startTime) return;
    perfRecord(name, performance.now() - startTime);
  }

  function perfReport() {
    const report = {};
    for (const [name, entry] of perf.stats) {
      report[name] = {
        count: entry.count,
        totalMs: +entry.total.toFixed(2),
        avgMs: +(entry.total / entry.count).toFixed(3),
        maxMs: +entry.max.toFixed(2),
      };
    }
    return report;
  }

  function runWhenIdle(callback, timeout) {
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(callback, {
        timeout,
      });
    } else {
      setTimeout(callback, 60);
    }
  }

  const blockIconURI =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAAIGNIUk0AAHomAACAhAAA+gAAAIDoAAB1MAAA6mAAADqYAAAXcJy6UTwAAAAGYktHRAD/AP8A/6C9p5MAAAAHdElNRQfqCAwUATlcnNTYAAAXWElEQVR42tWbeZBd1X3nP+fc/d33ul9v6tYugTYkIpAsEAbMADY4rkkFFw4zIYPjZVI2YyfUxKmamsnsnsQwA3YywDhVTsoeZ/EyKTvBnomNGAzGIIODoBEIEGq1ltbS3a+7X/db73rO/HHfk7pb3eoWECfzq3ol9X33vnu+3/M7v/M7v/M9gnfJbn7s5YUudwGbgV3A1cBWYC3QA/iA1bovBurAJDACHAYGgZeBI0B5/g8/fceud6Xd4p08fOv3DqC0XAj0NcBtwA3AptY189xLxYWv1VrPv5S0gA8BzwFPAH87nwwpFD/65ff8/AlYoMc3AXe2PjsBD0BKiZQSwzCQhoGUEiFE9mmDbxGglUIpRZqmpEqh0nQ2MU3gIPDd1mdo9svfrkdcMgELAL8c+CRwN7CxDdq0LCzLyoC3QF+Kaa1RaUqSpsRxTJokKKXaXx8Dvgl8FTj6Toi4pFbNA18Efh34TbJxjmma2I6DZVlIKS/lp5e0NE2Jo4goikjTtH35CPAo8KfA9NshYVkE3PLYS+i5t+4F/hNwOyBN08RxXSzLuuSevlRTShFFEVEYtolQwL5We15o3ye14kcfXjo2LNnaeb1uAZ8A/gOwWkqJ67rYjvN3DnwhIsIgIAzDdpw4DXwe+BrZrAIs7Q0XbfU88J3Avydzece2bVzPwzCMnyvw+RbHMUGzSZIkACHZkPgvwMxySFiUgHng+4AvAfcIIXBdF8d1f+69vpgppWg2m0Rh2L7058DngNJSJCyIYN6Y7wP+B3CXlBLP87Ad5x01WC9y/Z3QqbUmCALCIGgPib8EPtsmQaB56o7dFzxnLvhj55vSSdbzd0kpyfk+lmVxqaYBCRhSYhoS0zAwpDjnQUppUqVIUkWiFKlS6EskRAiB53kIIQiaTbTWd5ENid8EZvQiv3bB1VmubwH3A7/zdsC3QdumSc6xyTkWjmViSokU4oLho7Um1ZokTQmihHoY0Yxi4vNT3rItCAKajUb7zy8C/4ZWYJw/FOa0Yt64/xTwsBDCyfk+tm1fUm/kbIvOnIfv2JiGRLC46y/UIA1ESUo1CKk0mgRxckkkNBsNgiCAzAvuA77S/m42CeYiz+8lm+oc13UvCbxrmXTnfQqegyHEOdDLAT//Pts06Mnn6PRcZhpNyvXmsj3C9bx2zuC0sLzCrDxhPuGze79Ilmb+om3b5Hx/WdFeCEHR9+jJ57ANY9mAL8WCOKFUqVELwmXdr9KUWq3WTph+SJauT8N5L5CQrepm2a8Dt0spcVtBZSkzpWSgs0B/ZwFrKfB69kfM+1z8PZ5lsqqrk5788jpFGsZsDLe3sDEbswnMXtJeThY1peu6y0pyTEMyUOyg4C4wNWoAgVbZRyUaFStUqkijGJ2m6Fa4FwJM18WwDKQpESYIoRGyxVaLH0MK+jrzGIZgolJH6YuzZts2cRwThaFsYfs/wNE25vkx4JPA5vaiZikz5ALgNWgtUbEgacY0pqapj40zM3KMmTPHqY2OEDfqhNUp0jhEpylCSBDg967CLfaS6+mnuG4T+YFV+L195Pq6sXImwlAZKQJ68j5oKFXrC9US5pjruiRxjFJqcwvjv21/J2aN/U1ki4qNfj6/ZOATQjDQWaDoey3QAhVLwkqT8rHjTBw+xJnB5ygPH6JeOk1UK6OSGCUE2jDBMKD9b5IgkhiRppDGCCExbBfL7yTX3U/fFXtYtetGVuy4is61q7ByBtLUaBTjlRpTtQZL2axZ4RjZcBia7wF3AhtN01zWfN/le3TmPLQSpKGgcqrEqZ89y8mf7mP0tecJp0ukUYC2bXR3P2rr1aiuFaj1W1H5Tsh3gGGiTQuUQoRNRH0GOXYKefYkxtnjJKUzNIfOMjk0yJHH/4L8yg2suupGLrv5l+m/6ipy3T49uTxBqGkEEYi0FdUWGAqOQxRFKKU2trD+t9ke0AX8ANib832cJdzftUzWdHUhU4vpk6Mce/pxjuz7FhNDB0nCJn6hQLRqI8G6rSTrt6LXb0V39oDng2VnAc9s9bwh6fJsmomiqQXEETSq0Kgjj7+B+eoLmMOvISfHoFkHIXA6ull51U1s//An6Nt6JRMjxxgdO0Nx5y8g/cXrEI16nTBbL7wAfAgotz3gGmCnlHLJ3hcIutwC4UTIsaf/hkN/9SdMvHWAJI5Yu24d//hDt+Nf8z7+sF4kyhXBzYPjstKzuabXY1PB4mAl5fmqohZrul2DDw24vDwdc6iaIJRCxCF5S1Jbv5no6huJS2eQp45i/uxJnMMvEVSmOP6Tv2bs0PN0rLyMZnmMdR/8GGLnLtCKbHZvzSxoEAoEWLZNFEVorXe2MO9rE3Ab4JlLVHK0Bk+41A6f5OA3vszxnzxG1KhS7OrmV+76KJ/6jU/grN/Ex/afoOoYyEIXOcfhV/ot/uUai205iS2hnmq+N5Hy745FuK5FpyXpdi1oglSKXb0e6zyDfSWfWr6I7ugm7e4nvWwHG+pnuXLwCfb/6CmmJ87QmDqLm+/GL3QhYoEOLFQQEk3PEE6O4a5YgbumB4TGNE2klKRp6rUw7zNb7n8DcPHe1wIRGky98iJvfP0BJo4exLJtbr7lZn7rvs/y/vffgmFZfGb/MfaXmrByA45rc+96h99dKekyz8/beUPwa/0mUsDXJgWJgg4TZJqyJmeyu8OkFCmiRGW9WOgCywHXY6S/n9/5pVu492OH+PIffYWnnv4xYX2Gwf/5H+k7+BxmoZP6mWEaZ4/hr9rElk/+q5Y3aIQQmJbVToxuALpMsnrepnbldkFTAt0UlJ59mqG/eJDq6DG6e3r4zGc+zac+9c/p6ekB4JnxGn95fAr8IhgmpoDbC8wBP9vu6DUZBd4MICcFK2zJnmL23FioEGjWOIJ1eYuZ1OF1w6QxPsIfn6jyww+8n69fdy3f/Ob/4tFH/4hjx45z6sffBjRucRV9uz7Emtt+FadnAFVL0CpB+iamadLKIzcBm40Nd9/7S8BHDMOQCxY5NOim5OwTP+StP/sCjcnTbN++nQcffICPf/yj+L4PQKo1v/d6if1nK5DvBDfHClPz26ttuq2FCbAEDNeavDQd4hgGmztseh2BEDAVaTYXLPb0OKxyDaopjAQa3agyPlNja9Fj70CR9+zZzU3/6H3MVCocHRomSVPc4gCmm2dm6AATL/+E0Wf+hrhcoWPzdoSdVZG01g7wskm2Y2MahrEgeGKTqQMvcvRbXySYHmfvddfx0EMPsGvXVXNuHalHPH2qDLk8VkcRwxCkQtC4SI6igR+9MMhfDQ7TXexgx44r2HL5RhzTYEeHgQBSDW9UU16cjlEIyHeRNOo8fnqaezZ2YQrBjh3beeSRP2Dv3mv54hf/kFMjh6mPHkEgMLwCxa17KO7YjXQMtNRIKVFKmcDVJtl2FXIh91cGtSMnGPrGQwTTY9z6/lt58MH72bp1ywW3vlhuMhKk0DNAr+9xXdEErZlQi+fsk42AwVNjpLUapWqFH4+corR7Fze89xosw6Aca16cjjnZTMEw8QyDQBTRQZ39pTpDtZhthSxh832fT3/6N7jiim3c/4X/ynPP7Se/7hfY8qv/mo4d2zCLDsgUgZgd6LdKsr26C6O/kkRjNYa//SjTwwe58cYbePjhLy0IHuDNSkisBdgupTDhSD3BkILn6oKx5EI30MBXXzrCwZFx2qsgnaa8fuAAg6+/RS2B001FwYAP9jvc2W9yR7/Jmg4H/AJng5Sh2oWrwptuupE//bOv8bGPf5S0WqJ29ijB+Cj1Y6cIz5ZBzSFgrQn0iPkVGg2qCSPf/wajP3ucPXvew4MPPcCGDesX7c3RIM1WNCol0RavVRJONBVTsQkY/GKnZoOlIYoYma7zndeGeWT/IeJUgVKgsnW+jmLeeu0QGzZtZnPexDWyoRBqONFUVJOsgUmSUGrGC7alr6+XL3zh91g5MMDDjz7I8e95+Ks3s+nX7sMZ6J6Ntcck26WdS4AyqA0Nc/rH32Hj+rXc/8Dvc+WVOxYFH2vN6XoIqaJoCrZ1WUgJzUQTKTgawNcTwczYKIPP7udsucJEI+RcOUIpkEZGgtYE9ToyCfHzJpUY3qymDDcSxiKd1SuTBK0U1TBetE2FQp777vssh159hZ8OldnwT36bju2bQSqEPIfVN2ltUZ+7pEE1Uk49/i2MoMzn/vP9XH/9dSxlQmtwPITt0GNBlyXQSPKmwGmFlxP1mFdHy1m21nZDTfb/9r6faaGkQaqzvxUQao1vCDbmJKVE0Cx0kpRL1OOLV4fyhQLX7r2W042/xc+5rYbOQWtdWBLTkmCsxNShn/JP77qTe+65e0nwhhB0mNmivhzE/GCkiWVZOLbJJt9kT9HEMaCY8zBclzQMs95WKhs2hpGRIAQohd/Zge+6pAo8Cdd2ZblBrOBoQ/NMLSUBOtylS3XrN2zAqH2f8KmvIPK/hbl+xZzvTbJqqX0uTKUG1cOv0uOkXH/9e5e1MpRAr+9AWIEwxLRM1vgWWwoW/Y7AAJIUVvZ1s2btak68eTgD267v2U5GiBBgO2y7YgsdnoXQUIo0B6ZThIAwUdSihLA8gSM1G3Lmkm0rFotZglefgiignRW2LDaButba1lqDFqhqhHnqVVau6MLL5ZZ8Qdu2d7oInWKIlOtXdrG9YGAAsYZAgUFW5Nx19U4mz45SK5eznp8TexSrN2/kyi2XIwClod8WbM5JXpqOmYhUtloMA3pci00d7kXbpJKEk8eOo1SKObAN2dMPQs0uoNRNMllKl1YKYkly+ADO5GFSQ1Kv15ZNwDU9Pv0FjzEhGY0FqqaoJ5rpRJMoxc3dFiSC3p4ebrrtAwy+9DLjp0+TRBFohZvPs3HrVnZftQPHskhSKIWKRgprXEmu22JfKaSRSJAGO7ss1vqLD4Gg0eS5p55i8MABZNdarOvuQHS6INLZZbRJk0yTs0kphVaKdPglCKuAoDReImw0MSwTc4mhsDlvc/0Kn+9WFEeamsP1FITEFZo9BQPXEGidZXZr+vsY+OAHGC9PM1OrY5uS3s4OCvk8lhTZpCBgOlY8OxnTaWXPBkEESQw64YNr+sgZC69ca5UKzzzxJG8ceo24cw3OzvdhblyHMLMhp86X1keMDXffex2wR0oDy3LQsURXy5AmVMtlahMTHH/rLcZOnSZNEnK+vyAZphD4huSxo6NESITtYku4qdvkirykmmhKkcY3BZYE1xR0+R4rujrp6cjqipYUhAoqqcaRgg5LMpnAyVpMLW257tQYmx3N569eTbd9YfY6MznFvu//b4aHhmgW13Ny062ka/oRjmoNfz17//Bxk0yNlaQqNTFTrJ27MDZsQ01NMNOo8qyUdE+W6B55g1cGB+kfGGDn7t1cvnUrbs6b8/JbVvjc1uvy2FgJ7eVZ6dn0mfD8VMxwI6XDNljpSoSAmViTMwRSwGSo0Wh6bEmQap6eiFjjSHZ2WlzdYVKOUiabCYQBNKr8syvWcnn+QvcfO32GZ598kpMnTjKZX8/wqmtpdvtIK52Vcqi21CYBBo0Nd99rAHeitW/bFtIWyJyF0VNErOin0d1LubiWsrsSlERNneHM8WFGT51Gpyn5jgJWq4BqS8FlBYcnzsww0whJpcFwJBiup4QK9nZbrLAFg9WU58sxq1wD3xQ8X054fSZibc7EloKhasLhRko1yUgJU02pPA2VSd43UOCB3aspmOfdX6Upr79ykP/7gx8wXpqgVLiMoXXXEvXkkJaaswEYxzFxFNGKfV8yNtx9b4OsPrbWMAxM02xVlDRCKoSpsyWk71POryb1VuCmEc2J05wcHubMyRFQipzvYzsOq3MWHY7JkyfGqdWbNL1OAAqWZE+nyZlA8+xUTJhqVrkGSsGhasxEIuh3DQYcwdlmwkQzYSrWDNcTJksl1MQom3OCR65bz/ZZ0b9SLvP8Mz/hhWefo9KMOdWzkxPrdpMUHcQ88ADheWnNQeARY8Pd9wbANuB6hFi4HC5AGBptQ1joRq/YQmr4yEaZ6uQox48e5ehbQ5CmeF6OPQNFiq7F/vEqYaIgaOBKUKbN4ExMI05QStNjGwgEb1YjEiGoJ5oVjsFkAuPNBLRGBU3UxFm2dHl8+b0buHlFPuvJMOTNV1/jqR/uY3joCA2zg2P9ezizdhuqQyLMCxdgSimC8+P/28D32lXh24G/FlJ6hUJhyR2hXr9Ap5FDj0/hnXyV/OQQRmMSyzQodnWzcvUqVm/cyNNxjoeOTHO8kWQlrWIf+B2twiWsK7j0eQYvV9IsMscJedciSVKCRgNq0xA1uaHH4b/vXc97ujzCRpMzJ0/y6uAgJ44dI0ig1ruFE33bme4oIF0FcuEiRBRF1Gs1yDSHHwb2XVAW9zwP1/MuSoBlGKzpLmJLi7ihYbKMN/I63vhbeHEFFQdYlkXez3PKyjOocpywOhh1O5nu6CdGkhgm2iuAZWUJkVZQmYEkypKd+gwrRMxHNvbwL9bn8RsznDl1mpMnTjA9OUmiJUF+gJlVV1HqWcWEDsBIF1dVaE2tXm+P/wvK4mUy9eXeKIqwHeei1eE4TSlVa6zq6sQpCFSum6D3BprTO7FKZ/DG38KpnCGu1ihS4VYhCBHUhMXUWYfIzlEzbKpeEZ3roGZ7EIdQm8FBY8cBbhKy3VVsOvImz/1simazmeURpkvUfTmNgW1EfauJfJtKY/rccnoxS9KUJD63evxuCzMLbo15uRyue/E0E7L9ub7OfEa6BqUEaQyqniAqFazyGE5lDKM2gWhMIcMqlk7xbKuVj2fClaiVmCilssqtYaCUJlIKwy2QmB6h10VQGCDqWYPu7ccoWGhDMTozQy1ceru8XqsRZb0/Z2tMwBxtwO8Dv2sYBvlCYUm1pxCCvg4/26ic623ZbnAMKtboMIFmgKzPIMMAIwkxkxCiJsQhQivaIlhhOQjbJTVsYstF+50oL4/2XIRrYthgGJoUzdhMlZlGc0nwcRxTr9Xawe8LtDZHn75j1wW7w18F7krTdHMYBEsuhrTWTFTqoKE7nztXVBGtWUMagAM6b4IqoHQBrQSJ1sSqFQuVPq8LEIDMqsJIEFIgpcaQ2VY5IvOYRCnGZmrLAj8v8zvSwnjOTMgk56398qNkQsM/CMNQtgXPFzOlNaVqnUQpegs+ppRzdQ6i5WaGJptbFojQswmY8/3cewUQJAnjM8tXiYRhSJyNfdXCdrSN+dwrYWGJjGma+Pn8soXPOcemr+CTc5avKVqOiRbRlWbIRLVOlCxPMJUkCfVarZ36LiiRWUwlthf4DrDadhxyudyyJCmaTC7TmXMp+h6OaS5bHbYocKAZxZRrDapBuKQYom1KKeq1WltCexr4CC2R1HJUYi+QCY8fjsLQaStEl9PgVCmmag2qzZCC51BwHVzbyrSBs4ha7Pn294lSNKOYSiOgHkYkSi1bOKm1ptFozNYPf54FFGKz33nOFhJKCiFwPW9ZU+OchpDVCx3LJGfbuLaJbRoYbbFk6/UajVJZ4SRMEppRTDOKiZKseHEpitE2+Fm64eULJRcgoZMscNzzdkloE9F+mSEFUkhkWyqrzxOQKoXS+pJlshcB/+e0pLILgYdFhoDUCiUkrQc/Bzha67uajQZaqWXL5xZiOVWalBTSecF/qV5ZwpRSNBqNdqoLmVj6c23wYpGBd8lyecikZ57nLbyf+PdgSZLQPD/m4Z3K5RchYc6BCaMlQrwUGe27bVprwjAkDIL2VPfuHZhYhIQ5R2aEEFi2zXJFle+mxXFMEASzFzjv/pGZti11aEpKiW3b2I7zd0qE1po0TQmDoC1ygEUOTS12QOJtEdC2pY7NtVVmlm1jmua7dqRGKUWSJERRRHIeOPy8js1dhARY4OCkEALZqi+apnnJhydnH5pMkoQkSWbX8uHv6+DkEkQseHQWzh+fbX/EfDK0zkC3gLdL1/PS3n8YR2dn29s9PL1M+4d9eHq+/f96fP7/AVA/+mtM7QhMAAAAJXRFWHRkYXRlOmNyZWF0ZQAyMDI2LTA4LTEyVDIwOjAxOjQ1KzAwOjAwrxRBGQAAACV0RVh0ZGF0ZTptb2RpZnkAMjAyNi0wOC0xMlQyMDowMTo0NSswMDowMN5J+aUAAAAodEVYdGRhdGU6dGltZXN0YW1wADIwMjYtMDgtMTJUMjA6MDE6NTcrMDA6MDDSacnNAAAAAElFTkSuQmCC";

  const colorPrimary = "#17B9C7";
  const colorSecondary = "#149DA9";
  const colorTertiary = "#0F808A";

  const wipeDirectionBottomUp = "bottom-up";
  const wipeDirectionLeftRight = "left-right";
  const wipeDirectionUpDown = "up-down";
  const wipeDirectionRightLeft = "right-left";

  const maskTilingDefault = "repeat";
  const maskTilingModes = {
    repeat: [0, 0],
    mirror: [1, 1],
    "stretch edges": [2, 2],
    none: [3, 3],
    "repeat horizontally only": [0, 3],
    "repeat vertically only": [3, 0],
    "mirror horizontally only": [1, 3],
    "mirror vertically only": [3, 1],
    "repeat horizontally, mirror vertically": [0, 1],
    "mirror horizontally, repeat vertically": [1, 0],
    "repeat horizontally, stretch vertically": [0, 2],
    "stretch horizontally, repeat vertically": [2, 0],
  };
  const maskTilingNames = Object.keys(maskTilingModes);

  function resolveMaskTiling(state) {
    const key = state ? state.maskTiling : null;
    if (key && Object.prototype.hasOwnProperty.call(maskTilingModes, key))
      return maskTilingModes[key];
    return maskTilingModes[maskTilingDefault];
  }

  function clampPercent(value) {
    return Math.max(0, Math.min(100, value));
  }

  function clampPercentToUnit(value) {
    return clampPercent(value) / 100;
  }

  const gradientTypeLinear = "linear";
  const gradientTypeRadial = "radial";
  const gradientTypeConic = "conic";

  /* stolen from PM's animated text extension code :3 */
  const sansSerifId = "Sans Serif";
  const serifId = "Serif";
  const handwritingId = "Handwriting";
  const markerId = "Marker";
  const curlyId = "Curly";
  const pixelId = "Pixel";

  const playfulId = "Playful";
  const bubblyId = "Bubbly";
  const bitsAndBytesId = "Bits and Bytes";
  const technologicalId = "Technological";
  const arcadeId = "Arcade";
  const archivoId = "Archivo";
  const archivoBlackId = "Archivo Black";
  const scratchId = "Scratch";

  const randomId = "Random";

  const fontIds = [
    sansSerifId,
    serifId,
    handwritingId,
    markerId,
    curlyId,
    pixelId,
    playfulId,
    bubblyId,
    arcadeId,
    bitsAndBytesId,
    technologicalId,
    scratchId,
    archivoId,
    archivoBlackId,
  ];

  const languageFonts = [
    {
      id: "Chinese",
      text: "\u4E2D\u6587",
      lang: "zh-Hans",
      probes: ["\u4EEC", "\u56FD"],
    },
    {
      id: "Japanese",
      text: "\u65E5\u672C\u8A9E",
      lang: "ja",
      probes: ["\u3042", "\u30A2"],
    },
    {
      id: "Korean",
      text: "\uD55C\uAD6D\uC5B4",
      lang: "ko",
      probes: ["\uD55C", "\uAD6D"],
    },
  ];

  function availableBuiltInFontIds() {
    return fontIds.filter((id) => documentHasFontFace(id));
  }

  // in case the rendering screws up:
  const fontFallbacks = {
    [sansSerifId]: "sans-serif",
    [serifId]: "serif",
    [handwritingId]: "cursive",
    [markerId]: "fantasy",
    [curlyId]: "cursive",
    [pixelId]: "monospace",
    [playfulId]: "cursive",
    [bubblyId]: "cursive",
    [bitsAndBytesId]: "monospace",
    [technologicalId]: "sans-serif",
    [arcadeId]: "monospace",
    [archivoId]: "sans-serif",
    [archivoBlackId]: "sans-serif",
    [scratchId]: "sans-serif",
  };

  const emojiFontStack =
    '"Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"';

  function cssFontFamily(fontId) {
    const fallback = fontFallbacks[fontId] || "sans-serif";
    return `"${fontId}", ${emojiFontStack}, ${fallback}`;
  }

  const canvasLanguageSupported =
    typeof CanvasRenderingContext2D !== "undefined" &&
    "lang" in CanvasRenderingContext2D.prototype;

  function languageFontById(fontId) {
    for (const font of languageFonts) {
      if (font.id === fontId) return font;
    }
    return null;
  }

  function languageForFontCss(css) {
    const match = /^"([^"]*)"/.exec(css);
    const font = match ? languageFontById(match[1]) : null;
    return font ? font.lang : "inherit";
  }

  function applyCanvasLanguage(ctx, css) {
    if (!canvasLanguageSupported) return;
    const lang = languageForFontCss(css);
    if (ctx.lang !== lang) ctx.lang = lang;
  }

  const languageFontAvailability = new Map();

  function languageFontAvailable(font) {
    const cached = languageFontAvailability.get(font.id);
    if (cached !== undefined) return cached;
    let available = false;
    try {
      const size = 48;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const css = cssFontFamily(font.id);
      const draw = (char) => {
        ctx.clearRect(0, 0, size, size);
        ctx.font = `32px ${css}`;
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#000000";
        applyCanvasLanguage(ctx, css);
        ctx.fillText(char, 4, 36);
        return ctx.getImageData(0, 0, size, size).data;
      };
      const first = draw(font.probes[0]);
      const second = draw(font.probes[1]);
      let inked = false;
      let differs = false;
      for (let i = 3; i < first.length; i += 4) {
        if (first[i] !== 0 || second[i] !== 0) inked = true;
        if (first[i] !== second[i]) differs = true;
      }
      available = inked && differs;
    } catch (e) {
      available = false;
    }
    languageFontAvailability.set(font.id, available);
    return available;
  }

  const emojiCharRe =
    /\p{Extended_Pictographic}|\p{Emoji_Presentation}|\p{Regional_Indicator}|[#*0-9]\uFE0F?\u20E3/u;

  function isEmojiChar(char) {
    if (!char) return false;
    emojiCharRe.lastIndex = 0;
    return emojiCharRe.test(char);
  }

  function randomFontOtherThan(currentFont) {
    const others = availableBuiltInFontIds().filter((id) => id !== currentFont);
    return others.length
      ? others[Math.floor(Math.random() * others.length)]
      : currentFont;
  }

  function buildFontMenuItems() {
    const builtIns = [
      {
        text: "Sans Serif",
        value: sansSerifId,
      },
      {
        text: "Serif",
        value: serifId,
      },
      {
        text: "Handwriting",
        value: handwritingId,
      },
      {
        text: "Marker",
        value: markerId,
      },
      {
        text: "Curly",
        value: curlyId,
      },
      {
        text: "Pixel",
        value: pixelId,
      },
      {
        text: "Playful",
        value: playfulId,
      },
      {
        text: "Bubbly",
        value: bubblyId,
      },
      {
        text: "Arcade",
        value: arcadeId,
      },
      {
        text: "Bits and Bytes",
        value: bitsAndBytesId,
      },
      {
        text: "Technological",
        value: technologicalId,
      },
      {
        text: "Scratch",
        value: scratchId,
      },
      {
        text: "Archivo",
        value: archivoId,
      },
      {
        text: "Archivo Black",
        value: archivoBlackId,
      },
    ].filter((font) => documentHasFontFace(font.value));

    const languageItems = languageFonts
      .filter((font) => languageFontAvailable(font))
      .map((font) => ({
        text: font.text,
        value: font.id,
      }));

    const customFonts = [];
    Array.from(document.fonts).forEach((face) => {
      const family = faceFamilyName(face);
      if (
        !fontIds.includes(family) &&
        !languageFontById(family) &&
        !customFonts.some((f) => f.value === family) &&
        isTextFontFamily(family)
      ) {
        customFonts.push({
          text: family,
          value: family,
        });
      }
    });

    return [
      ...builtIns,
      ...languageItems,
      ...customFonts,
      {
        text: "random font",
        value: randomId,
      },
    ];
  }

  const knownTags = [
    "color",
    "b",
    "i",
    "u",
    "s",
    "size",
    "font",
    "gradient",
    "blur",
    "shadow",
    "border",
    "layer",
    "effect",
    "perspective",
    "dimensions",
    "arrange",
  ];
  const selfClosingTags = ["wait", "minlinefontsize"];
  const tagBodyRe = /^(\/?)([a-z0-9_-]+)(?:=([\s\S]+))?$/i;
  const escapedTagRe = /(\\+)(?=[\[\]])/g;

  function findTagEnd(text, start, respectQuotes) {
    let depth = 0;
    let quote = "";
    let backslashes = 0;
    for (let i = start + 1; i < text.length; i++) {
      const char = text[i];
      if (char === "\\") {
        backslashes++;
        continue;
      }
      const escaped = backslashes % 2 === 1;
      backslashes = 0;
      if (respectQuotes && !escaped) {
        if (quote) {
          if (char === quote) quote = "";
          continue;
        }
        if (char === '"' || char === "'" || char === "`") {
          quote = char;
          continue;
        }
      } else if (respectQuotes && quote) {
        continue;
      }
      if (escaped) continue;
      if (char === "[") {
        depth++;
      } else if (char === "]") {
        if (depth === 0) return i;
        depth--;
      }
    }
    return -1;
  }

  function findNextTag(text, fromIndex) {
    let bracketIndex = text.indexOf("[", fromIndex);
    while (bracketIndex !== -1) {
      let prefixStart = bracketIndex;
      while (prefixStart > 0 && text[prefixStart - 1] === "\\") prefixStart--;
      const backslashCount = bracketIndex - prefixStart;
      if (backslashCount % 2 === 0) {
        let end = findTagEnd(text, bracketIndex, true);
        if (end === -1) end = findTagEnd(text, bracketIndex, false);
        if (end !== -1) {
          const body = text.slice(bracketIndex + 1, end);
          const parsed = tagBodyRe.exec(body);
          if (parsed && (parsed[3] === undefined || parsed[3].length > 0)) {
            const match = [
              text.slice(prefixStart, end + 1),
              text.slice(prefixStart, bracketIndex),
              parsed[1],
              parsed[2],
              parsed[3],
            ];
            match.index = prefixStart;
            return match;
          }
        }
      }
      bracketIndex = text.indexOf("[", bracketIndex + 1);
    }
    return null;
  }

  function unescapeTagEscapes(text) {
    return text.replace(escapedTagRe, (backslashes) =>
      "\\".repeat(Math.floor(backslashes.length / 2))
    );
  }

  function unescapeTagBackslashPairs(text) {
    return text.replace(/\\\\/g, "\\");
  }

  function normalizeGradientType(value) {
    const t = Scratch.Cast.toString(value || "")
      .toLowerCase()
      .trim();
    if (t === gradientTypeRadial) return gradientTypeRadial;
    if (t === gradientTypeConic) return gradientTypeConic;
    return gradientTypeLinear;
  }

  function parseGradientValue(value) {
    if (!value) return null;
    const parts = value.split("|");
    const colorsPart = parts[0] || "";
    const anglePart = parts.length > 1 ? parts[1] : "";
    const typePart = parts.length > 2 ? parts[2] : "";
    const colors = colorsPart
      .split(",")
      .map((c) => c.trim())
      .filter((c) => c.length > 0);
    if (colors.length < 2) return null;
    const angle = Scratch.Cast.toNumber(anglePart.trim());
    const type = normalizeGradientType(typePart.trim());
    return {
      colors,
      angle,
      type,
    };
  }

  function parseShadowValue(value) {
    if (!value) return null;
    const parts = value.split("|");
    const color = (parts[0] || "").trim();
    if (!color) return null;
    const opacity = clampPercent(
      Scratch.Cast.toNumber(parts.length > 1 ? parts[1] : "")
    );
    const blur = Math.max(
      0,
      Scratch.Cast.toNumber(parts.length > 2 ? parts[2] : "")
    );
    const offsetX = Scratch.Cast.toNumber(parts.length > 3 ? parts[3] : "");
    const offsetY = Scratch.Cast.toNumber(parts.length > 4 ? parts[4] : "");
    return {
      color,
      opacity,
      blur,
      offsetX,
      offsetY,
    };
  }

  function parseBorderValue(value) {
    if (!value) return null;
    const parts = value.split("|");
    const color = (parts[0] || "").trim();
    if (!color) return null;
    const opacity = clampPercent(
      Scratch.Cast.toNumber(parts.length > 1 ? parts[1] : "")
    );
    const size = Math.max(
      0,
      Scratch.Cast.toNumber(parts.length > 2 ? parts[2] : "")
    );
    return {
      color,
      opacity,
      size,
    };
  }

  function parseLayerValue(value, fallback) {
    if (
      value === undefined ||
      value === null ||
      Scratch.Cast.toString(value).trim() === ""
    )
      return fallback || 0;
    const layer = Scratch.Cast.toNumber(value);
    return Number.isFinite(layer) ? layer : fallback || 0;
  }

  function parsePerspectiveValue(value) {
    if (!value) return null;
    const parts = value.split("|");
    if (parts.length !== 4) return null;
    const values = parts.map((part) => Scratch.Cast.toNumber(part));
    if (!values.every(Number.isFinite)) return null;
    return {
      x: values[0],
      y: values[1],
      rotation: values[2],
      scaleStrength: 0.85 * (1 - clampRange(values[3], 0, 100) / 100),
    };
  }

  function parseDimensionsValue(value) {
    if (!value) return null;
    const parts = value.split(";");
    if (parts.length !== 2) return null;
    const width = Scratch.Cast.toNumber(parts[0]);
    const height = Scratch.Cast.toNumber(parts[1]);
    if (!Number.isFinite(width) || !Number.isFinite(height)) return null;
    return { width, height };
  }

  const effectNames = [
    "color",
    "fisheye",
    "whirl",
    "pixelate",
    "mosaic",
    "brightness",
    "saturation",
    "red",
    "green",
    "blue",
    "opaque",
  ];
  const effectNameSet = new Set(effectNames);
  const effectBits = {
    color: 1,
    fisheye: 2,
    whirl: 4,
    pixelate: 8,
    mosaic: 16,
    brightness: 32,
    saturation: 64,
    red: 128,
    green: 256,
    blue: 512,
    opaque: 1024,
  };
  const effectStateCache = new Map();
  const effectStateCacheLimit = 512;

  function clampRange(value, min, max) {
    return Math.max(min, Math.min(value, max));
  }

  function normalizeEffectName(raw) {
    const name = Scratch.Cast.toString(raw).trim().toLowerCase();
    return effectNameSet.has(name) ? name : null;
  }

  function parseEffectValue(value) {
    if (!value) return null;
    const parts = value.split("|");
    const name = normalizeEffectName(parts[0]);
    if (!name) return null;
    const amount = Scratch.Cast.toNumber(parts.length > 1 ? parts[1] : "");
    return {
      name,
      amount: Number.isFinite(amount) ? amount : 0,
    };
  }

  function addEffectAmount(effects, name, amount) {
    const next = Object.assign({}, effects);
    next[name] = (next[name] || 0) + amount;
    return next;
  }

  function buildEffectState(effects, key) {
    const read = (name) => {
      const amount = effects[name];
      return Number.isFinite(amount) ? amount : 0;
    };
    let mask = 0;
    for (const name in effectBits) {
      if (read(name)) mask |= effectBits[name];
    }
    return {
      key,
      hash: hashString(key),
      mask,
      hue: (read("color") / 200) % 1,
      fisheye: Math.max(0, (read("fisheye") + 100) / 100),
      whirl: (-read("whirl") * Math.PI) / 180,
      pixelate: Math.abs(read("pixelate")) / 10,
      mosaic: clampRange(
        Math.round((Math.abs(read("mosaic")) + 10) / 10),
        1,
        512
      ),
      brightness: clampRange(read("brightness"), -100, 100) / 100,
      saturation: read("saturation") / 100 + 1,
      red: (clampRange(read("red"), -100, 100) / 100) * 4 + 1,
      green: (clampRange(read("green"), -100, 100) / 100) * 4 + 1,
      blue: (clampRange(read("blue"), -100, 100) / 100) * 4 + 1,
      opaque: clampRange(Math.ceil(read("opaque")), 1, 100),
    };
  }

  function resolveEffectState(base, override) {
    if (!base && !override) return null;
    let merged = base || {};
    if (override) {
      merged = Object.assign({}, base);
      for (const name in override) merged[name] = override[name];
    }
    let key = "";
    for (let i = 0; i < effectNames.length; i++) {
      const amount = merged[effectNames[i]];
      if (amount && Number.isFinite(amount))
        key += effectNames[i] + ":" + amount + ";";
    }
    if (!key) return null;
    let state = effectStateCache.get(key);
    if (state === undefined) {
      state = buildEffectState(merged, key);
      if (state.mask === 0) state = null;
      if (effectStateCache.size >= effectStateCacheLimit)
        effectStateCache.clear();
      effectStateCache.set(key, state);
    }
    return state;
  }

  let gradientSpanIdSeq = 1;

  const graphemeSegmenter =
    typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
      : null;

  function splitGraphemes(str) {
    if (!str) return [];
    if (graphemeSegmenter) {
      const out = [];
      for (const seg of graphemeSegmenter.segment(str)) out.push(seg.segment);
      return out;
    }
    return Array.from(str);
  }

  function compileArrangementExpression(source) {
    const tokens = [];
    let remaining = Scratch.Cast.toString(source || "");
    while (remaining.trim()) {
      remaining = remaining.trimStart();
      const match = remaining.match(
        /^(?:(\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[a-z_][a-z0-9_]*|[()+\-*/%^,])/i
      );
      if (!match) return null;
      tokens.push(match[0]);
      remaining = remaining.slice(match[0].length);
    }
    if (!tokens.length) return null;
    const squarePoint = (size, index, count) => {
      if (count < 4) {
        const t = (index / Math.max(count, 1)) * 4;
        const side = Math.min(3, Math.floor(t));
        const step = t - Math.floor(t);
        if (side === 0) return { x: -size + 2 * size * step, y: -size };
        if (side === 1) return { x: size, y: -size + 2 * size * step };
        if (side === 2) return { x: size - 2 * size * step, y: size };
        return { x: -size, y: size - 2 * size * step };
      }
      const extraPerSide = [0, 0, 0, 0];
      const sideOrder = [0, 2, 1, 3];
      for (let extra = 0; extra < count - 4; extra++) {
        extraPerSide[sideOrder[extra % sideOrder.length]]++;
      }
      const points = [];
      const corners = [
        { x: -size, y: -size },
        { x: size, y: -size },
        { x: size, y: size },
        { x: -size, y: size },
      ];
      for (let side = 0; side < 4; side++) {
        const start = corners[side];
        const end = corners[(side + 1) % 4];
        points.push(start);
        for (let point = 1; point <= extraPerSide[side]; point++) {
          const ratio = point / (extraPerSide[side] + 1);
          points.push({
            x: start.x + (end.x - start.x) * ratio,
            y: start.y + (end.y - start.y) * ratio,
          });
        }
      }
      return points[index] || corners[0];
    };
    let cursor = 0;
    const functions = {
      abs: Math.abs,
      acos: Math.acos,
      asin: Math.asin,
      atan: Math.atan,
      ceil: Math.ceil,
      cos: Math.cos,
      exp: Math.exp,
      floor: Math.floor,
      log: Math.log,
      max: Math.max,
      min: Math.min,
      round: Math.round,
      sin: Math.sin,
      sqrt: Math.sqrt,
      squarex: (size, index, count) => squarePoint(size, index, count).x,
      squarey: (size, index, count) => squarePoint(size, index, count).y,
      tan: Math.tan,
    };
    const parsePrimary = () => {
      const token = tokens[cursor++];
      if (token === undefined) throw new Error("expression ended");
      if (token === "(") {
        const value = parseBinary(0);
        if (tokens[cursor++] !== ")")
          throw new Error("missing close parenthesis");
        return value;
      }
      if (token === "+" || token === "-") {
        const value = parsePrimary();
        return token === "+" ? value : (i, n) => -value(i, n);
      }
      if (/^(?:\d|\.)/.test(token)) {
        const value = Scratch.Cast.toNumber(token);
        return () => value;
      }
      const name = token.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(functions, name)) {
        if (tokens[cursor++] !== "(")
          throw new Error("function requires arguments");
        const args = [];
        if (tokens[cursor] !== ")") {
          do {
            args.push(parseBinary(0));
            if (tokens[cursor] !== ",") break;
            cursor++;
          } while (true);
        }
        if (tokens[cursor++] !== ")")
          throw new Error("missing function close parenthesis");
        return (i, n) => functions[name](...args.map((arg) => arg(i, n)));
      }
      if (name === "i" || name === "index") return (i) => i;
      if (name === "n" || name === "count") return (i, n) => n;
      if (name === "pi") return () => Math.PI;
      if (name === "tau") return () => Math.PI * 2;
      throw new Error("unknown expression name");
    };
    const precedence = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2, "^": 3 };
    const parseBinary = (minPrecedence) => {
      let left = parsePrimary();
      while (cursor < tokens.length) {
        const operator = tokens[cursor];
        const level = precedence[operator];
        if (level === undefined || level < minPrecedence) break;
        cursor++;
        const right = parseBinary(level + (operator === "^" ? 0 : 1));
        const previous = left;
        if (operator === "+") left = (i, n) => previous(i, n) + right(i, n);
        else if (operator === "-")
          left = (i, n) => previous(i, n) - right(i, n);
        else if (operator === "*")
          left = (i, n) => previous(i, n) * right(i, n);
        else if (operator === "/")
          left = (i, n) => previous(i, n) / right(i, n);
        else if (operator === "%")
          left = (i, n) => previous(i, n) % right(i, n);
        else left = (i, n) => Math.pow(previous(i, n), right(i, n));
      }
      return left;
    };
    try {
      const expression = parseBinary(0);
      if (cursor !== tokens.length) return null;
      return (i, n) => {
        const result = expression(i, n);
        return Number.isFinite(result)
          ? clampRange(result, -100000, 100000)
          : 0;
      };
    } catch (e) {
      return null;
    }
  }

  function parseArrangementValue(value, id) {
    if (!value) return null;
    const separator = value.indexOf("|");
    if (separator < 0 || value.indexOf("|", separator + 1) >= 0) return null;
    const x = compileArrangementExpression(value.slice(0, separator));
    const y = compileArrangementExpression(value.slice(separator + 1));
    if (!x || !y) return null;
    return { id, x, y };
  }

  function parseRichText(text, base) {
    text = prepareImageMarkup(text);
    const families = new Set([base.font]);
    const stack = [
      Object.assign(
        {
          customTags: [],
          customTagData: [],
          gradientOccurrenceIndex: -1,
          shadow: null,
          border: null,
          layer: 0,
          effects: null,
          perspectives: [],
          dimensions: null,
          arrangement: null,
        },
        base
      ),
    ];
    const out = [];
    let i = 0;
    let match;
    let gradientOccurrenceSeq = 0;
    let arrangementOccurrenceSeq = 0;
    const minLineSizes = [];
    const appendText = (segment) => {
      const graphemes = splitGraphemes(segment);
      for (const g of graphemes) {
        const style = stack[stack.length - 1];
        const imageInfo = imageCharacterTokens.get(g) || null;
        out.push({
          char: g,
          image: imageInfo,
          color: style.color,
          bold: style.bold,
          italic: style.italic,
          underline: style.underline,
          strike: style.strike,
          size: imageInfo ? imageScaledSize(style.size, imageInfo) : style.size,
          font: style.font,
          blur: style.blur,
          tags: style.customTags,
          tagData: style.customTagData,
          gradient: style.gradient,
          gradientSpanId: style.gradientSpanId,
          gradientOccurrenceIndex: style.gradientOccurrenceIndex,
          shadow: style.shadow,
          border: style.border,
          layer: style.layer || 0,
          effects: style.effects || null,
          perspectives: style.perspectives || [],
          dimensions: style.dimensions || null,
          arrangement: style.arrangement || null,
        });
        families.add(style.font);
      }
    };
    while ((match = findNextTag(text, i)) !== null || i < text.length) {
      const tagStart = match ? match.index : text.length;
      if (i < tagStart) {
        appendText(unescapeTagEscapes(text.slice(i, tagStart)));
        i = tagStart;
      }
      if (!match) break;
      appendText(unescapeTagBackslashPairs(match[1]));
      const closing = match[2] === "/";
      const tag = match[3].toLowerCase();
      const value = match[4];
      if (selfClosingTags.indexOf(tag) !== -1) {
        if (tag === "minlinefontsize" && !closing) {
          const minSize = Scratch.Cast.toNumber(value);
          if (Number.isFinite(minSize) && minSize > 0)
            minLineSizes.push({ index: out.length, size: minSize });
        }
        i = match.index + match[0].length;
        continue;
      }
      if (closing) {
        if (stack.length > 1) stack.pop();
      } else {
        const prev = stack[stack.length - 1];
        const top = {
          color: prev.color,
          bold: prev.bold,
          italic: prev.italic,
          underline: prev.underline,
          strike: prev.strike,
          size: prev.size,
          font: prev.font,
          blur: prev.blur,
          customTags: prev.customTags,
          customTagData: prev.customTagData,
          gradient: prev.gradient,
          gradientSpanId: prev.gradientSpanId,
          gradientOccurrenceIndex: prev.gradientOccurrenceIndex,
          shadow: prev.shadow,
          border: prev.border,
          layer: prev.layer || 0,
          effects: prev.effects || null,
          perspectives: prev.perspectives || [],
          dimensions: prev.dimensions || null,
          arrangement: prev.arrangement || null,
        };
        if (knownTags.indexOf(tag) !== -1) {
          switch (tag) {
            case "color":
              top.color = value || top.color;
              break;
            case "b":
              top.bold = true;
              break;
            case "i":
              top.italic = true;
              break;
            case "u":
              top.underline = true;
              break;
            case "s":
              top.strike = true;
              break;
            case "size":
              top.size = Scratch.Cast.toNumber(value) || top.size;
              break;
            case "font":
              top.font =
                value === randomId
                  ? randomFontOtherThan(prev.font)
                  : value || top.font;
              break;
            case "gradient": {
              const parsed = parseGradientValue(value);
              top.gradient = parsed || top.gradient;
              top.gradientSpanId = parsed
                ? gradientSpanIdSeq++
                : top.gradientSpanId;
              top.gradientOccurrenceIndex = parsed
                ? gradientOccurrenceSeq++
                : top.gradientOccurrenceIndex;
              break;
            }
            case "blur":
              top.blur = clampPercent(Scratch.Cast.toNumber(value));
              break;
            case "shadow": {
              const parsedShadow = parseShadowValue(value);
              top.shadow = parsedShadow || top.shadow;
              break;
            }
            case "border": {
              const parsedBorder = parseBorderValue(value);
              top.border = parsedBorder || top.border;
              break;
            }
            case "layer":
              top.layer = parseLayerValue(value, top.layer);
              break;
            case "effect": {
              const parsedEffect = parseEffectValue(value);
              if (parsedEffect)
                top.effects = addEffectAmount(
                  top.effects,
                  parsedEffect.name,
                  parsedEffect.amount
                );
              break;
            }
            case "perspective": {
              const parsedPerspective = parsePerspectiveValue(value);
              if (parsedPerspective)
                top.perspectives = top.perspectives.concat([parsedPerspective]);
              break;
            }
            case "dimensions":
              top.dimensions = parseDimensionsValue(value) || top.dimensions;
              break;
            case "arrange":
              top.arrangement =
                parseArrangementValue(value, arrangementOccurrenceSeq++) ||
                top.arrangement;
              break;
          }
        } else {
          top.customTags = top.customTags.concat([tag]);
          top.customTagData = top.customTagData.concat([
            value === undefined ? "" : value,
          ]);
        }
        stack.push(top);
      }
      i = match.index + match[0].length;
    }
    out.families = families;
    out.minLineSizes = minLineSizes;
    const arrangementGroups = new Map();
    for (const char of out) {
      if (char.char === "\n") continue;
      if (!char.arrangement) continue;
      let group = arrangementGroups.get(char.arrangement.id);
      if (!group) {
        group = { arrangement: char.arrangement, chars: [] };
        arrangementGroups.set(char.arrangement.id, group);
      }
      group.chars.push(char);
    }
    for (const group of arrangementGroups.values()) {
      const count = group.chars.length;
      for (let index = 0; index < count; index++) {
        const char = group.chars[index];
        char.arrangementOffset = {
          x: group.arrangement.x(index, count),
          y: group.arrangement.y(index, count),
        };
      }
    }
    for (const char of out) {
      if (!char.dimensions) continue;
      const scaleX = Math.max(
        0.01,
        (base.size + char.dimensions.width) / base.size
      );
      const scaleY = Math.max(
        0.01,
        (base.size + char.dimensions.height) / base.size
      );
      char.dimensionScaleX = scaleX;
      char.dimensionScaleY = scaleY;
    }
    out.dimensions = null;
    return out;
  }

  function characterStyleSnapshot(style) {
    return {
      color: style.color,
      bold: style.bold,
      italic: style.italic,
      underline: style.underline,
      strike: style.strike,
      size: style.size,
      font: style.font,
      blur: style.blur,
      tags: Array.isArray(style.tags) ? style.tags.slice() : [],
    };
  }

  function styleSnapshotMatches(snapshot, style) {
    if (!snapshot) return false;
    if (snapshot.color !== style.color) return false;
    if (snapshot.bold !== style.bold) return false;
    if (snapshot.italic !== style.italic) return false;
    if (snapshot.underline !== style.underline) return false;
    if (snapshot.strike !== style.strike) return false;
    if (snapshot.size !== style.size) return false;
    if (snapshot.font !== style.font) return false;
    if (snapshot.blur !== style.blur) return false;
    const tags = Array.isArray(style.tags) ? style.tags : null;
    const snapTags = snapshot.tags;
    if (!tags) return snapTags.length === 0;
    if (tags.length !== snapTags.length) return false;
    for (let i = 0; i < tags.length; i++) {
      if (tags[i] !== snapTags[i]) return false;
    }
    return true;
  }

  function applyCharacterStyleOverrides(chars, overrides) {
    const families = chars.families;
    for (const index in overrides) {
      const char = chars[index];
      const override = overrides[index];
      if (!char || !override) continue;
      if (override.color !== undefined) char.color = override.color;
      if (override.bold !== undefined) char.bold = override.bold;
      if (override.italic !== undefined) char.italic = override.italic;
      if (override.underline !== undefined) char.underline = override.underline;
      if (override.strike !== undefined) char.strike = override.strike;
      if (override.size !== undefined) char.size = override.size;
      if (override.font !== undefined) char.font = override.font;
      if (override.blur !== undefined) char.blur = override.blur;
      if (Number.isFinite(override.dimensionOffsetX))
        char.dimensionScaleX = Math.max(
          0.01,
          (char.size + override.dimensionOffsetX) / char.size
        );
      if (Number.isFinite(override.dimensionOffsetY))
        char.dimensionScaleY = Math.max(
          0.01,
          (char.size + override.dimensionOffsetY) / char.size
        );
      if (families) families.add(override.font);
    }
  }

  function characterStyleFromJSON(value, base) {
    if (!value || typeof value !== "object" || Array.isArray(value))
      return null;
    const style = characterStyleSnapshot(base);
    if (typeof value.color === "string") style.color = value.color;
    if (typeof value.bold === "boolean") style.bold = value.bold;
    if (typeof value.italic === "boolean") style.italic = value.italic;
    if (typeof value.underline === "boolean") style.underline = value.underline;
    if (typeof value.strike === "boolean") style.strike = value.strike;
    if (Number.isFinite(value.size)) style.size = Math.max(1, value.size);
    if (typeof value.font === "string") style.font = value.font;
    if (Number.isFinite(value.blur)) style.blur = clampPercent(value.blur);
    if (
      Array.isArray(value.tags) &&
      value.tags.every((tag) => typeof tag === "string")
    ) {
      style.tags = value.tags.slice();
    }
    return style;
  }

  let stripMarkupCacheKey = null;
  let stripMarkupCacheValue = null;

  function stripMarkup(text) {
    if (text === stripMarkupCacheKey) return stripMarkupCacheValue;
    const markup = prepareImageMarkup(text);
    let result = "";
    let lastIndex = 0;
    let match;
    while ((match = findNextTag(markup, lastIndex)) !== null) {
      result += markup.slice(lastIndex, match.index);
      result += unescapeTagBackslashPairs(match[1]);
      lastIndex = match.index + match[0].length;
    }
    result = unescapeTagEscapes(result + markup.slice(lastIndex));
    stripMarkupCacheKey = text;
    stripMarkupCacheValue = result;
    return result;
  }

  function defaultBaseStyle() {
    return {
      color: "#9966ff",
      bold: false,
      italic: false,
      underline: false,
      strike: false,
      size: 32,
      font: handwritingId,
      blur: 0,
      customTags: [],
      gradient: null,
      gradientSpanId: null,
      shadow: null,
      border: null,
      layer: 0,
      effects: null,
    };
  }

  const waitRe = /(?<!\\)((?:\\\\)*)\[wait=([0-9]*\.?[0-9]+)\]/gi;

  let splitWaitStagesCacheKey = null;
  let splitWaitStagesCacheValue = null;

  function splitWaitStages(text) {
    if (text === splitWaitStagesCacheKey) return splitWaitStagesCacheValue;
    waitRe.lastIndex = 0;
    const stages = [];
    let i = 0;
    let match;
    let textSoFar = "";
    while ((match = waitRe.exec(text)) !== null) {
      textSoFar += text.slice(i, match.index) + match[1];
      stages.push({
        text: textSoFar,
        waitAfter: Math.max(0, Scratch.Cast.toNumber(match[2])),
      });
      i = match.index + match[0].length;
    }
    textSoFar += text.slice(i);
    stages.push({
      text: textSoFar,
      waitAfter: 0,
    });
    splitWaitStagesCacheKey = text;
    splitWaitStagesCacheValue = stages;
    return stages;
  }

  const verticalAnchorModes = ["top", "center", "bottom", "line"];

  function getVerticalAnchorOffset(state, layout, fallbackLineHeight) {
    if (state.verticalAnchor === "top") return 0;
    if (state.verticalAnchor === "bottom") return layout.totalHeight;
    const lineCount = layout.lines.length;
    const line = state.verticalAnchorLine;
    const index = Math.max(
      0,
      Math.min(lineCount - 1, line < 0 ? lineCount + line : line - 1)
    );
    if (index === 0)
      return (lineCount ? layout.lineHeights[0] : fallbackLineHeight) / 2;
    return (
      layout.lineVerticalOriginOffset +
      layout.lineCenterBases[index] +
      layout.lineVerticalOffsets[index]
    );
  }

  function defaultState() {
    return {
      rawText: "",
      totalRawText: "",
      finalText: "",
      visible: false,
      baseStyle: defaultBaseStyle(),
      align: "center",
      smoothing: true,
      mapMasksToStageCoordinates: false,
      maskTiling: maskTilingDefault,
      cullOffscreen: true,
      cullRegion: null,
      cullBounds: null,
      emojiMode: 1,
      verticalAnchor: "center",
      verticalAnchorLine: 1,
      letterSpacing: 0,
      lineSpacing: 1.2,
      listingPadding: true,
      lineHeightUsesDefaultSize: false,
      wordWrap: true,
      typingSpeeds: {
        default: 0.05,
        symbols: 0.05,
        punctuation: 0.15,
        numbers: 0.05,
      },
      customTypingSpeeds: {},
      maxWidth: null,
      maxHeight: null,
      textShadow: {
        enabled: false,
        color: "#000000",
        opacity: 50,
        blur: 8,
        offsetX: 0,
        offsetY: 0,
      },
      textBackground: {
        enabled: false,
        color: "#000000",
        opacity: 50,
        radius: 8,
        padding: 8,
      },
      textBackgroundBorder: {
        color: "#000000",
        size: 0,
        roundness: 100,
      },
      textBorder: {
        enabled: false,
        color: "#000000",
        opacity: 100,
        size: 2,
      },
      charOverrides: {},
      charOverridesVersion: 0,
      charEffects: {},
      charTransformsVersion: 0,
      animationDirtyIndices: new Set(),
      animationDirtyVersion: 0,
      animationDirtyBaseVersion: 0,
      resetCharTransformsOnText: true,
      charStyleOverrides: {},
      charStyleOverridesVersion: 0,
      charMasks: {},
      charMasksVersion: 0,
      charMaskGeometryVersion: 0,
      typingControl: null,
      skinId: null,
      drawableWidth: 0,
      drawableHeight: 0,
      charBoxes: [],
      charsByTag: new Map(),
      shapeKey: null,
      layoutKey: null,
      layout: null,
      charBoxesLayout: null,
      paintOps: null,
      paintOpsByCharIndex: null,
      paintOpsKey: null,
      paintOpsGeometryKey: null,
      paintOpsTransformsVersion: 0,
      paintOpsMasksVersion: 0,
      paintOpsLayout: null,
      paintDirty: true,
      paintFingerprint: null,
      renderInFlight: false,
      renderQueued: false,
      lastFamiliesKey: null,
      lastFontDefs: "",
      revealToken: 0,
      fontsPendingAtMeasure: false,
      hasPaintedOnce: false,
      taggedIndicesCache: null,
      taggedIndicesCacheKey: null,
      taggedEntriesCache: null,
      taggedEntriesCacheKey: null,
      charLineIndicesCache: null,
      charLineIndicesCacheKey: null,
      wordSpansCache: null,
      wordSpansCacheKey: null,
      paintOpPool: [],
      renderResolution: "global",
      typingFullRaw: null,
      typingBoxKey: null,
      typingBoxWidth: 0,
      typingBoxHeight: 0,
      typingBoxLineWidths: null,
      typingBoxGradientSpans: null,
      isTyping: false,
    };
  }

  function getShapeKey(state) {
    const base = state.baseStyle;
    return [
      state.rawText,
      state.listingPadding ? 1 : 0,
      state.lineHeightUsesDefaultSize ? 1 : 0,
      state.wordWrap === false ? 0 : 1,
      base.color,
      base.bold ? 1 : 0,
      base.italic ? 1 : 0,
      base.underline ? 1 : 0,
      base.strike ? 1 : 0,
      base.size,
      base.font,
      state.letterSpacing,
      state.lineSpacing,
      state.maxWidth || 0,
      state.maxHeight || 0,
      state.charStyleOverridesVersion,
    ].join("\u0001");
  }

  function resolveSpriteTarget(sprite, util) {
    const self = util.target;
    if (sprite === "_myself_") return self;
    if (self && !self.isStage && self.getName() === sprite) return self;
    return runtime.getSpriteTargetByName(sprite);
  }

  function getState(target) {
    let state = target.getCustomState(stateKey);
    if (!state) {
      state = defaultState();
      target.setCustomState(stateKey, state);
      installFencePatch(renderer);
    } else if (!state.iiMigrated) {
      const defaults = defaultState();
      state.textShadow = Object.assign(
        defaults.textShadow,
        state.textShadow || {}
      );
      state.textBackground = Object.assign(
        defaults.textBackground,
        state.textBackground || {}
      );
      state.textBackgroundBorder = Object.assign(
        defaults.textBackgroundBorder,
        state.textBackgroundBorder || {}
      );
      state.textBorder = Object.assign(
        defaults.textBorder,
        state.textBorder || {}
      );
      state.typingSpeeds = Object.assign(
        defaults.typingSpeeds,
        state.typingSpeeds || {}
      );
      state.customTypingSpeeds = Object.assign(
        {},
        state.customTypingSpeeds || {}
      );
      state.smoothing =
        state.smoothing === undefined
          ? defaults.smoothing
          : Scratch.Cast.toBoolean(state.smoothing);
      state.listingPadding =
        state.listingPadding === undefined
          ? defaults.listingPadding
          : Scratch.Cast.toBoolean(state.listingPadding);
      state.lineHeightUsesDefaultSize =
        state.lineHeightUsesDefaultSize === undefined
          ? defaults.lineHeightUsesDefaultSize
          : Scratch.Cast.toBoolean(state.lineHeightUsesDefaultSize);
      state.wordWrap =
        state.wordWrap === undefined
          ? defaults.wordWrap
          : Scratch.Cast.toBoolean(state.wordWrap);
      if (
        !["global", "native", "1x", "2x", "3x", "4x"].includes(
          state.renderResolution
        )
      )
        state.renderResolution = defaults.renderResolution;
      state.mapMasksToStageCoordinates =
        state.mapMasksToStageCoordinates === undefined
          ? defaults.mapMasksToStageCoordinates
          : Scratch.Cast.toBoolean(state.mapMasksToStageCoordinates);
      if (
        !Object.prototype.hasOwnProperty.call(maskTilingModes, state.maskTiling)
      )
        state.maskTiling = defaults.maskTiling;
      state.cullOffscreen =
        state.cullOffscreen === undefined
          ? defaults.cullOffscreen
          : Scratch.Cast.toBoolean(state.cullOffscreen);
      if (state.emojiMode !== 1 && state.emojiMode !== 2)
        state.emojiMode = defaults.emojiMode;
      if (!verticalAnchorModes.includes(state.verticalAnchor))
        state.verticalAnchor = defaults.verticalAnchor;
      if (
        !Number.isInteger(state.verticalAnchorLine) ||
        state.verticalAnchorLine === 0
      )
        state.verticalAnchorLine = defaults.verticalAnchorLine;
      state.charStyleOverrides = Object.assign(
        {},
        state.charStyleOverrides || {}
      );
      state.resetCharTransformsOnText =
        state.resetCharTransformsOnText === undefined
          ? defaults.resetCharTransformsOnText
          : Scratch.Cast.toBoolean(state.resetCharTransformsOnText);
      if (typeof state.charStyleOverridesVersion !== "number")
        state.charStyleOverridesVersion = 0;
      if (typeof state.charTransformsVersion !== "number")
        state.charTransformsVersion = 0;
      if (typeof state.paintOpsTransformsVersion !== "number")
        state.paintOpsTransformsVersion = 0;
      if (typeof state.paintOpsMasksVersion !== "number")
        state.paintOpsMasksVersion = 0;
      if (!(state.animationDirtyIndices instanceof Set))
        state.animationDirtyIndices = new Set();
      if (state.typingControl !== "skip" && state.typingControl !== "stop")
        state.typingControl = null;
      state.iiMigrated = true;
    }
    if (!(state.animationDirtyIndices instanceof Set))
      state.animationDirtyIndices = new Set();
    if (
      state.renderResolution !== "global" &&
      !renderResolutionModes.includes(state.renderResolution)
    )
      state.renderResolution = "global";
    if (state.listingPadding === undefined) state.listingPadding = true;
    if (state.lineHeightUsesDefaultSize === undefined)
      state.lineHeightUsesDefaultSize = false;
    if (state.wordWrap === undefined) state.wordWrap = true;
    if (state.mapMasksToStageCoordinates === undefined)
      state.mapMasksToStageCoordinates = false;
    if (
      !Object.prototype.hasOwnProperty.call(maskTilingModes, state.maskTiling)
    )
      state.maskTiling = maskTilingDefault;
    return state;
  }

  const typingPunctuation = ".,!?;:…";
  const typingSymbols = "@#$%^&*+=<>/\\|~`_-()[]{}";

  function typingGroupForCharacter(char) {
    if (/^[0-9]$/.test(char)) return "numbers";
    if (typingPunctuation.includes(char)) return "punctuation";
    if (typingSymbols.includes(char)) return "symbols";
    return "default";
  }

  function typingDelayForCharacter(state, char) {
    if (_hasOwn.call(state.customTypingSpeeds, char))
      return state.customTypingSpeeds[char];
    return state.typingSpeeds[typingGroupForCharacter(char)];
  }

  // double backslash escapes
  function decodeInlineEscapes(text) {
    text = Scratch.Cast.toString(text);
    let result = "";
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char !== "\\" || i + 1 >= text.length) {
        result += char;
        continue;
      }
      const next = text[i + 1];
      if (next === "\\") {
        result += "\\";
        i++;
      } else if (next === "n") {
        result += "\n";
        i++;
      } else if (next === "r") {
        result += "\r";
        i++;
      } else if (next === "t") {
        result += "\t";
        i++;
      } else {
        result += char;
      }
    }
    return result;
  }

  function splitTypingSteps(text) {
    const steps = [];
    let lastIndex = 0;
    let match;

    const addCharacters = (value) => {
      const addPlainCharacters = (plain) => {
        for (const char of splitGraphemes(plain)) {
          steps.push({ content: char, char });
        }
      };
      const images = /(\\*)\{([^{}]+)\}/g;
      let last = 0;
      let imageMatch;
      while ((imageMatch = images.exec(value)) !== null) {
        if (
          imageMatch[1].length % 2 === 1 ||
          !parseImageMarkupContent(imageMatch[2])
        )
          continue;
        addPlainCharacters(value.slice(last, imageMatch.index));
        steps.push({
          content: imageMatch[0],
          char: imageMatch[1] ? "\\" : null,
          image: !imageMatch[1],
        });
        last = images.lastIndex;
      }
      addPlainCharacters(value.slice(last));
    };

    while ((match = findNextTag(text, lastIndex)) !== null) {
      addCharacters(text.slice(lastIndex, match.index));
      const tag = match[3].toLowerCase();
      const value = match[4];
      if (selfClosingTags.indexOf(tag) !== -1) {
        if (tag === "wait") {
          if (match[1]) {
            steps.push({
              content: match[0],
              char: "\\",
            });
          }
          steps.push({
            content: "",
            char: null,
            wait: Math.max(0, Scratch.Cast.toNumber(value)),
          });
        } else {
          steps.push({
            content: match[0],
            char: match[1] ? "\\" : null,
          });
        }
      } else {
        steps.push({
          content: match[0],
          char: match[1] ? "\\" : null,
        });
      }
      lastIndex = match.index + match[0].length;
    }
    addCharacters(text.slice(lastIndex));
    return steps;
  }

  function exportTextSettings(state) {
    return JSON.stringify({
      version: 1,
      baseStyle: {
        color: state.baseStyle.color,
        bold: state.baseStyle.bold,
        italic: state.baseStyle.italic,
        underline: state.baseStyle.underline,
        strike: state.baseStyle.strike,
        size: state.baseStyle.size,
        font: state.baseStyle.font,
      },
      align: state.align,
      smoothing: state.smoothing,
      renderResolution: state.renderResolution,
      mapMasksToStageCoordinates: state.mapMasksToStageCoordinates,
      maskTiling: state.maskTiling,
      cullOffscreen: state.cullOffscreen,
      emojiMode: state.emojiMode,
      verticalAnchor: state.verticalAnchor,
      verticalAnchorLine: state.verticalAnchorLine,
      resetCharTransformsOnText: state.resetCharTransformsOnText,
      letterSpacing: state.letterSpacing,
      lineSpacing: state.lineSpacing,
      listingPadding: state.listingPadding,
      lineHeightUsesDefaultSize: state.lineHeightUsesDefaultSize,
      wordWrap: state.wordWrap,
      typingSpeeds: Object.assign({}, state.typingSpeeds),
      customTypingSpeeds: Object.assign({}, state.customTypingSpeeds),
      maxWidth: state.maxWidth,
      maxHeight: state.maxHeight,
      textShadow: Object.assign({}, state.textShadow),
      textBackground: Object.assign({}, state.textBackground),
      textBackgroundBorder: Object.assign({}, state.textBackgroundBorder),
      textBorder: Object.assign({}, state.textBorder),
    });
  }

  function applyTextSettings(state, settings) {
    if (!settings || typeof settings !== "object" || Array.isArray(settings))
      return false;

    const base = settings.baseStyle;
    if (base && typeof base === "object" && !Array.isArray(base)) {
      if (typeof base.color === "string") state.baseStyle.color = base.color;
      if (typeof base.bold === "boolean") state.baseStyle.bold = base.bold;
      if (typeof base.italic === "boolean")
        state.baseStyle.italic = base.italic;
      if (typeof base.underline === "boolean")
        state.baseStyle.underline = base.underline;
      if (typeof base.strike === "boolean")
        state.baseStyle.strike = base.strike;
      if (Number.isFinite(base.size))
        state.baseStyle.size = Math.max(1, base.size);
      if (typeof base.font === "string") state.baseStyle.font = base.font;
    }
    if (
      settings.align === "left" ||
      settings.align === "center" ||
      settings.align === "right" ||
      settings.align === "justify"
    ) {
      state.align = settings.align;
    }
    if (settings.smoothing !== undefined)
      state.smoothing = Scratch.Cast.toBoolean(settings.smoothing);
    if (
      ["global", "native", "1x", "2x", "3x", "4x"].includes(
        settings.renderResolution
      )
    )
      state.renderResolution = settings.renderResolution;
    if (typeof settings.mapMasksToStageCoordinates === "boolean") {
      state.mapMasksToStageCoordinates = settings.mapMasksToStageCoordinates;
    }
    if (
      typeof settings.maskTiling === "string" &&
      Object.prototype.hasOwnProperty.call(maskTilingModes, settings.maskTiling)
    ) {
      state.maskTiling = settings.maskTiling;
    }
    if (settings.cullOffscreen !== undefined)
      state.cullOffscreen = Scratch.Cast.toBoolean(settings.cullOffscreen);
    if (settings.emojiMode === 1 || settings.emojiMode === 2)
      state.emojiMode = settings.emojiMode;
    if (verticalAnchorModes.includes(settings.verticalAnchor)) {
      state.verticalAnchor = settings.verticalAnchor;
    } else if (settings.growDownwardOnly !== undefined) {
      const growDownwardOnly = Scratch.Cast.toBoolean(
        settings.growDownwardOnly
      );
      state.verticalAnchor = growDownwardOnly ? "line" : "center";
      state.verticalAnchorLine = 1;
    }
    if (
      Number.isInteger(settings.verticalAnchorLine) &&
      settings.verticalAnchorLine !== 0
    )
      state.verticalAnchorLine = settings.verticalAnchorLine;
    if (settings.resetCharTransformsOnText !== undefined)
      state.resetCharTransformsOnText = Scratch.Cast.toBoolean(
        settings.resetCharTransformsOnText
      );
    if (Number.isFinite(settings.letterSpacing))
      state.letterSpacing = settings.letterSpacing;
    if (Number.isFinite(settings.lineSpacing))
      state.lineSpacing = Math.max(0, settings.lineSpacing);
    if (typeof settings.listingPadding === "boolean")
      state.listingPadding = settings.listingPadding;
    if (typeof settings.lineHeightUsesDefaultSize === "boolean")
      state.lineHeightUsesDefaultSize = settings.lineHeightUsesDefaultSize;
    if (typeof settings.wordWrap === "boolean")
      state.wordWrap = settings.wordWrap;
    if (
      settings.typingSpeeds &&
      typeof settings.typingSpeeds === "object" &&
      !Array.isArray(settings.typingSpeeds)
    ) {
      for (const group of ["default", "symbols", "punctuation", "numbers"]) {
        if (Number.isFinite(settings.typingSpeeds[group])) {
          state.typingSpeeds[group] = Math.max(0, settings.typingSpeeds[group]);
        }
      }
    }
    if (
      settings.customTypingSpeeds &&
      typeof settings.customTypingSpeeds === "object" &&
      !Array.isArray(settings.customTypingSpeeds)
    ) {
      state.customTypingSpeeds = {};
      for (const char in settings.customTypingSpeeds) {
        if (Number.isFinite(settings.customTypingSpeeds[char])) {
          state.customTypingSpeeds[char] = Math.max(
            0,
            settings.customTypingSpeeds[char]
          );
        }
      }
    }
    if (settings.maxWidth === null || Number.isFinite(settings.maxWidth))
      state.maxWidth = settings.maxWidth;
    if (settings.maxHeight === null || Number.isFinite(settings.maxHeight))
      state.maxHeight = settings.maxHeight;

    const copySettings = (source, target, keys) => {
      if (!source || typeof source !== "object" || Array.isArray(source))
        return;
      for (const key of keys) {
        if (
          typeof target[key] === "boolean" &&
          typeof source[key] === "boolean"
        ) {
          target[key] = source[key];
        } else if (
          typeof target[key] === "number" &&
          Number.isFinite(source[key])
        ) {
          target[key] = source[key];
        } else if (
          typeof target[key] === "string" &&
          typeof source[key] === "string"
        ) {
          target[key] = source[key];
        }
      }
    };

    copySettings(settings.textShadow, state.textShadow, [
      "enabled",
      "color",
      "opacity",
      "blur",
      "offsetX",
      "offsetY",
    ]);
    copySettings(settings.textBackground, state.textBackground, [
      "enabled",
      "color",
      "opacity",
      "radius",
      "padding",
    ]);
    copySettings(settings.textBackgroundBorder, state.textBackgroundBorder, [
      "color",
      "size",
      "roundness",
    ]);
    copySettings(settings.textBorder, state.textBorder, [
      "enabled",
      "color",
      "opacity",
      "size",
    ]);
    state.shapeKey = null;
    state.layoutKey = null;
    state.layout = null;
    state.paintDirty = true;
    state.paintFingerprint = null;
    return true;
  }

  function getCharOverride(state, index) {
    if (!state.charOverrides[index]) {
      state.charOverrides[index] = {
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
        scale: 1,
        color: null,
      };
      state.charOverridesVersion++;
      state.charTransformsVersion++;
    }
    return state.charOverrides[index];
  }

  function resetCharacterTransformsState(state) {
    const hasEffects =
      !!state.charEffects && Object.keys(state.charEffects).length > 0;
    const hasDimensionOverrides = Object.keys(
      state.charStyleOverrides || {}
    ).some((index) => {
      const override = state.charStyleOverrides[index];
      return (
        override &&
        (override.dimensionOffsetX !== undefined ||
          override.dimensionOffsetY !== undefined)
      );
    });
    if (
      !Object.keys(state.charOverrides).length &&
      !hasEffects &&
      !hasDimensionOverrides
    )
      return;
    state.charOverrides = {};
    state.charEffects = {};
    for (const index in state.charStyleOverrides) {
      const override = state.charStyleOverrides[index];
      if (!override) continue;
      delete override.dimensionOffsetX;
      delete override.dimensionOffsetY;
      if (!Object.keys(override).length) delete state.charStyleOverrides[index];
    }
    state.charOverridesVersion++;
    state.charTransformsVersion++;
    state.charStyleOverridesVersion++;
    state.shapeKey = null;
    state.layout = null;
    state.paintDirty = true;
    state.paintFingerprint = null;
  }

  function setCharMaskForIndex(state, index, mask) {
    state.charMasks[index] = mask;
    state.charMasksVersion++;
    state.charMaskGeometryVersion++;
  }

  function clearCharMaskForIndex(state, index) {
    if (!state.charMasks[index]) return false;
    delete state.charMasks[index];
    state.charMasksVersion++;
    state.charMaskGeometryVersion++;
    return true;
  }

  function emptyAABB() {
    return { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  }

  function aabbIsFinite(box) {
    return (
      Number.isFinite(box.minX) &&
      Number.isFinite(box.maxX) &&
      Number.isFinite(box.minY) &&
      Number.isFinite(box.maxY)
    );
  }

  function expandAABBToPoint(box, x, y) {
    box.minX = Math.min(box.minX, x);
    box.maxX = Math.max(box.maxX, x);
    box.minY = Math.min(box.minY, y);
    box.maxY = Math.max(box.maxY, y);
    return box;
  }

  function pointsToAABB(points) {
    const box = emptyAABB();
    for (const [x, y] of points) expandAABBToPoint(box, x, y);
    return box;
  }

  function charLocalAABB(state, startIdx, endIdx) {
    const box = emptyAABB();
    let found = false;
    for (let idx = startIdx; idx <= endIdx; idx++) {
      const charBox = state.charBoxes[idx];
      if (!charBox) continue;
      found = true;
      const halfW = charBox.width / 2;
      const halfH = charBox.height / 2;
      expandAABBToPoint(box, charBox.x - halfW, charBox.y - halfH);
      expandAABBToPoint(box, charBox.x + halfW, charBox.y + halfH);
    }
    if (!found) return null;
    return box;
  }

  function localAABBToStageAABB(local, target) {
    const scale = (Number.isFinite(target.size) ? target.size : 100) / 100;
    const corners = [
      [local.minX * scale, local.minY * scale],
      [local.maxX * scale, local.minY * scale],
      [local.maxX * scale, local.maxY * scale],
      [local.minX * scale, local.maxY * scale],
    ];
    const rotationStyle = target.rotationStyle;
    if (rotationStyle === "all around" || rotationStyle === undefined) {
      const angle = ((90 - target.direction) * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      for (let i = 0; i < corners.length; i++) {
        const [x, y] = corners[i];
        corners[i] = [x * cos - y * sin, x * sin + y * cos];
      }
    } else if (rotationStyle === "left-right" && target.direction < 0) {
      for (let i = 0; i < corners.length; i++) {
        corners[i][0] = -corners[i][0];
      }
    }
    const box = pointsToAABB(corners);
    return {
      left: target.x + box.minX,
      right: target.x + box.maxX,
      bottom: target.y + box.minY,
      top: target.y + box.maxY,
    };
  }

  function indexRange(startArg, endArg) {
    let start = Math.round(startArg) - 1;
    let end = Math.round(endArg) - 1;
    if (end < start) {
      const tmp = start;
      start = end;
      end = tmp;
    }
    return {
      start,
      end,
    };
  }

  const renderResolutionModes = ["native", "1x", "2x", "3x", "4x"];
  let globalTextResolution = "3x";
  let destScale = 1;
  let lastNativeResolution = null;

  function nativeResolutionScale() {
    const canvas = renderer.canvas;
    if (!canvas) return 1;
    const stageWidth = runtime.stageWidth;
    let displayWidth = canvas.clientWidth;
    if (
      !(displayWidth > 0) &&
      typeof canvas.getBoundingClientRect === "function"
    ) {
      displayWidth = canvas.getBoundingClientRect().width;
    }
    const devicePixelRatio =
      typeof window !== "undefined" && window.devicePixelRatio > 0
        ? window.devicePixelRatio
        : 1;
    const backingScale = canvas.width / stageWidth;
    const displayScale =
      displayWidth > 0 ? (displayWidth * devicePixelRatio) / stageWidth : 0;
    const ratio = Math.max(backingScale, displayScale);
    return Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
  }

  function resolutionScaleForMode(mode) {
    if (mode === "native") return nativeResolutionScale();
    const scale = Number.parseFloat(mode);
    return Number.isFinite(scale) && scale > 0
      ? scale
      : nativeResolutionScale();
  }

  function resolutionScaleForState(state) {
    const mode =
      state && state.renderResolution && state.renderResolution !== "global"
        ? state.renderResolution
        : globalTextResolution;
    return resolutionScaleForMode(mode);
  }

  function refreshNativeResolutionTargets() {
    const current = nativeResolutionScale();
    if (lastNativeResolution === current) return;
    lastNativeResolution = current;
    const globalUsesNative = globalTextResolution === "native";
    for (const target of runtime.targets || []) {
      const state = target.getCustomState(stateKey);
      if (!state || !state.visible) continue;
      if (
        state.renderResolution === "native" ||
        ((!state.renderResolution || state.renderResolution === "global") &&
          globalUsesNative)
      ) {
        schedulePaint(target, state);
      }
    }
  }
  const glyphCache = new Map();
  let framePinnedGlyphKeys = null;
  let framePinnedGlyphKeysRefCount = 0;
  const glyphMeasureCanvas = document.createElement("canvas");
  const glyphMeasureCtx = glyphMeasureCanvas.getContext("2d", {
    willReadFrequently: false,
  });
  try {
    glyphMeasureCtx.textRendering = "optimizeLegibility";
  } catch (e) {}

  const glyphCacheLimit = 2000;
  const glyphCacheByteLimit = 192 * 1024 * 1024;
  let glyphCacheBytes = 0;
  const tintCacheLimit = 512;

  const glyphShapeCanvasPool = [];
  const tintedCanvasPool = [];
  const stencilCanvasPool = [];
  const genericPoolLimit = 256;

  function acquirePooledCanvas(pool, w, h) {
    const canvas = pool.pop() || document.createElement("canvas");
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    return canvas;
  }

  function releasePooledCanvas(pool, canvas) {
    if (!canvas) return;
    if (typeof ImageBitmap !== "undefined" && canvas instanceof ImageBitmap) {
      canvas.close();
      return;
    }
    if (pool.length < genericPoolLimit) pool.push(canvas);
  }

  function glyphCacheKey(
    char,
    fontFamily,
    size,
    weight,
    style,
    scale = destScale
  ) {
    return (
      char +
      "\u0001" +
      fontFamily +
      "\u0001" +
      size +
      "\u0001" +
      weight +
      "\u0001" +
      style +
      "\u0001" +
      scale
    );
  }

  function computeGlyphBox(m, px, isColorGlyph) {
    const fontAscent =
      typeof m.fontBoundingBoxAscent === "number"
        ? m.fontBoundingBoxAscent
        : null;
    const fontDescent =
      typeof m.fontBoundingBoxDescent === "number"
        ? m.fontBoundingBoxDescent
        : null;
    const ascent = Math.ceil(
      fontAscent ?? m.actualBoundingBoxAscent ?? px * 0.9
    );
    const descent = Math.ceil(
      fontDescent ?? m.actualBoundingBoxDescent ?? px * 0.3
    );
    const leftBearing = isColorGlyph
      ? 0
      : Math.ceil(Math.max(0, m.actualBoundingBoxLeft || 0));
    const rightBearing = isColorGlyph
      ? Math.ceil(Math.max(m.width || 0, 1))
      : Math.ceil(Math.max(m.actualBoundingBoxRight || 0, m.width || 0));
    const inkAscent = isColorGlyph
      ? 0
      : Math.max(0, m.actualBoundingBoxAscent || 0);
    const inkDescent = isColorGlyph
      ? 0
      : Math.max(0, m.actualBoundingBoxDescent || 0);
    const overshoot = Math.max(0, inkAscent - ascent, inkDescent - descent);
    const pad = Math.max(
      2,
      Math.round(px * (isColorGlyph ? 0.35 : 0.15) + overshoot)
    );
    return {
      ascent,
      descent,
      leftBearing,
      rightBearing,
      pad,
      canvasW: Math.max(1, leftBearing + rightBearing + pad * 2),
      canvasH: Math.max(1, ascent + descent + pad * 2),
      baselineX: pad + leftBearing,
      baselineY: pad + ascent,
      advance: m.width,
    };
  }

  function buildGlyphShape(canvas, box, isColorGlyph, scale = destScale) {
    return {
      canvas,
      tinted: new Map(),
      shadows: new Map(),
      blurred: new Map(),
      advance: box.advance / scale,
      baselineOriginXEm: box.baselineX / scale,
      baselineOriginYEm: box.baselineY / scale,
      fontAscentEm: box.ascent / scale,
      fontDescentEm: box.descent / scale,
      isColorGlyph,
      bytes: canvas.width * canvas.height * 4,
    };
  }

  function rasterizeGlyph(char, fontFamily, size, weight, style) {
    const startTime = perfStart();
    const px = Math.max(1, Math.round(size * destScale));
    const fontStr = `${style} ${weight} ${px}px ${fontFamily}`;
    const isColorGlyph = isEmojiChar(char);

    glyphMeasureCtx.font = fontStr;
    applyCanvasLanguage(glyphMeasureCtx, fontFamily);
    glyphMeasureCtx.textBaseline = "alphabetic";
    const box = computeGlyphBox(
      glyphMeasureCtx.measureText(char),
      px,
      isColorGlyph
    );

    const canvas = acquirePooledCanvas(
      glyphShapeCanvasPool,
      box.canvasW,
      box.canvasH
    );
    const ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = fontStr;
    applyCanvasLanguage(ctx, fontFamily);
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#ffffff";
    try {
      ctx.textRendering = "optimizeLegibility";
    } catch (e) {}
    ctx.fillText(char, box.baselineX, box.baselineY);

    const shape = buildGlyphShape(canvas, box, isColorGlyph);
    perfEnd("glyph.rasterize.main", startTime);
    return shape;
  }

  function evictGLTextureForShape(shape) {
    if (glCompositorInstance) glCompositorInstance.evictGlyphTexture(shape);
  }

  function releaseGlyphOwnedCanvases(shape) {
    releasePooledCanvas(glyphShapeCanvasPool, shape.canvas);
    if (shape.tinted) {
      for (const tintedCanvas of shape.tinted.values()) {
        releasePooledCanvas(tintedCanvasPool, tintedCanvas);
      }
    }
    if (shape.blurred) {
      for (const blurredEntry of shape.blurred.values()) {
        releasePooledCanvas(tintedCanvasPool, blurredEntry.canvas);
        evictGLTextureForShape(blurredEntry);
      }
    }
    const stencil = maskGlyphStencilCache.get(shape);
    if (stencil) {
      maskGlyphStencilCache.delete(shape);
      releasePooledCanvas(stencilCanvasPool, stencil);
    }
    evictGLTextureForShape(shape);
  }

  function pinGlyphKeysForFrame(keys) {
    if (!framePinnedGlyphKeys) framePinnedGlyphKeys = new Map();
    for (const key of keys) {
      framePinnedGlyphKeys.set(key, (framePinnedGlyphKeys.get(key) || 0) + 1);
    }
    framePinnedGlyphKeysRefCount++;
    return keys;
  }

  function unpinGlyphKeysForFrame(keys) {
    if (framePinnedGlyphKeys) {
      for (const key of keys) {
        const count = framePinnedGlyphKeys.get(key) || 0;
        if (count <= 1) {
          framePinnedGlyphKeys.delete(key);
        } else {
          framePinnedGlyphKeys.set(key, count - 1);
        }
      }
    }
    framePinnedGlyphKeysRefCount--;
    if (framePinnedGlyphKeysRefCount <= 0) {
      framePinnedGlyphKeysRefCount = 0;
      framePinnedGlyphKeys = null;
    }
  }

  function removeGlyphShape(key) {
    const shape = glyphCache.get(key);
    glyphCache.delete(key);
    if (shape) {
      glyphCacheBytes -= shape.bytes || 0;
      releaseGlyphOwnedCanvases(shape);
    }
  }

  function makeRoomInGlyphCache() {
    while (
      glyphCache.size >= glyphCacheLimit ||
      glyphCacheBytes > glyphCacheByteLimit
    ) {
      let evictedKey;
      for (const candidateKey of glyphCache.keys()) {
        if (!framePinnedGlyphKeys || !framePinnedGlyphKeys.has(candidateKey)) {
          evictedKey = candidateKey;
          break;
        }
      }
      if (evictedKey === undefined) return;
      removeGlyphShape(evictedKey);
    }
  }

  function getGlyphShape(char, fontFamily, size, weight, style) {
    const key = glyphCacheKey(char, fontFamily, size, weight, style);
    let entry = glyphCache.get(key);
    if (!entry) {
      makeRoomInGlyphCache();
      entry = rasterizeGlyph(char, fontFamily, size, weight, style);
      glyphCache.set(key, entry);
      glyphCacheBytes += entry.bytes;
    }
    return entry;
  }

  function decodeBase64ToBytes(base64) {
    if (typeof Uint8Array.fromBase64 === "function") {
      return Uint8Array.fromBase64(base64);
    }
    const bin = atob(base64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function classifyFontFormat(url, formatHint) {
    const hint = (formatHint || "").trim().toLowerCase();
    if (hint === "truetype" || hint === "ttf") return "ttf";
    if (hint === "opentype" || hint === "otf") return "otf";
    if (hint === "woff") return "woff";
    if (hint === "woff2") return "woff2";
    const lower = url.toLowerCase();
    if (lower.startsWith("data:")) {
      const semi = lower.indexOf(",");
      const meta = semi !== -1 ? lower.slice(0, semi) : lower.slice(0, 64);
      if (meta.includes("woff2")) return "woff2";
      if (meta.includes("woff")) return "woff";
      if (meta.includes("otf") || meta.includes("opentype") || meta.includes("cff")) return "otf";
      if (meta.includes("ttf") || meta.includes("truetype")) return "ttf";
      return "unknown";
    }
    const clean = lower.split(/[?#]/)[0];
    if (clean.endsWith(".woff2")) return "woff2";
    if (clean.endsWith(".woff")) return "woff";
    if (clean.endsWith(".otf")) return "otf";
    if (clean.endsWith(".ttf")) return "ttf";
    return "unknown";
  }

  function parseFontSrcCandidates(src) {
    if (!src) return [];
    const re =
      /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)(?:\s*format\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\))?/gi;
    const list = [];
    let match;
    let index = 0;
    while ((match = re.exec(src)) !== null) {
      const url =
        match[1] !== undefined
          ? match[1]
          : match[2] !== undefined
            ? match[2]
            : match[3] || "";
      if (!url) continue;
      const rawFmt =
        match[4] !== undefined
          ? match[4]
          : match[5] !== undefined
            ? match[5]
            : match[6] || "";
      const format = classifyFontFormat(url, rawFmt);
      const isData = url.slice(0, 5).toLowerCase() === "data:";
      const tier =
        format === "ttf" || format === "otf"
          ? 0
          : format === "woff"
            ? 1
            : format === "unknown"
              ? 2
              : 3;
      list.push({
        url,
        format,
        priority: tier * 2 + (isData ? 0 : 1),
        index: index++,
      });
    }
    list.sort((a, b) => a.priority - b.priority || a.index - b.index);
    return list;
  }

  function parseCssWeightRange(weightStr) {
    if (!weightStr) return [400, 400];
    const tokens = String(weightStr).trim().toLowerCase().split(/\s+/);
    const parseOne = (t) => {
      if (t === "normal") return 400;
      if (t === "bold") return 700;
      const n = Number(t);
      return Number.isFinite(n) && n > 0 ? n : 400;
    };
    if (tokens.length >= 2) {
      const a = parseOne(tokens[0]);
      const b = parseOne(tokens[1]);
      return a <= b ? [a, b] : [b, a];
    }
    const w = parseOne(tokens[0]);
    return [w, w];
  }

  function normalizeCssFontStyle(styleStr) {
    const s = String(styleStr || "normal").trim().toLowerCase();
    if (s.startsWith("italic")) return "italic";
    if (s.startsWith("oblique")) return "oblique";
    return "normal";
  }

  function inflateRawBytes(src, start, end) {
    const len = end - start;
    let bytePos = start;
    let bitBuf = 0;
    let bitCount = 0;
    const fillBits = (n) => {
      while (bitCount < n && bytePos < end) {
        bitBuf |= src[bytePos++] << bitCount;
        bitCount += 8;
      }
    };
    const needBits = (n) => {
      fillBits(n);
      if (bitCount < n) throw new Error("EOF");
    };
    const readBits = (n) => {
      if (n === 0) return 0;
      needBits(n);
      const v = bitBuf & ((1 << n) - 1);
      bitBuf >>>= n;
      bitCount -= n;
      return v;
    };
    const buildTree = (lengths, numSyms) => {
      const blCount = new Int32Array(16);
      let maxLen = 0;
      for (let i = 0; i < numSyms; i++) {
        const l = lengths[i];
        if (l > 0) {
          blCount[l]++;
          if (l > maxLen) maxLen = l;
        }
      }
      if (maxLen === 0) return { maxLen: 0, table: new Int32Array(1), mask: 0 };
      const nextCode = new Int32Array(16);
      let code = 0;
      for (let bits = 1; bits <= maxLen; bits++) {
        code = (code + blCount[bits - 1]) << 1;
        nextCode[bits] = code;
      }
      const tableSize = 1 << maxLen;
      const table = new Int32Array(tableSize);
      table.fill(-1);
      for (let sym = 0; sym < numSyms; sym++) {
        const l = lengths[sym];
        if (l === 0) continue;
        const c = nextCode[l]++;
        let rev = 0;
        for (let b = 0; b < l; b++) rev = (rev << 1) | ((c >>> b) & 1);
        const step = 1 << l;
        const val = (sym << 5) | l;
        for (let idx = rev; idx < tableSize; idx += step) table[idx] = val;
      }
      return { maxLen, table, mask: tableSize - 1 };
    };
    const decodeSym = (tree) => {
      fillBits(tree.maxLen);
      const entry = tree.table[bitBuf & tree.mask];
      if (entry < 0) throw new Error("BadHuffman");
      const l = entry & 31;
      if (l > bitCount) throw new Error("EOF");
      bitBuf >>>= l;
      bitCount -= l;
      return entry >>> 5;
    };
    const fixedLit = new Uint8Array(288);
    for (let i = 0; i <= 143; i++) fixedLit[i] = 8;
    for (let i = 144; i <= 255; i++) fixedLit[i] = 9;
    for (let i = 256; i <= 279; i++) fixedLit[i] = 7;
    for (let i = 280; i <= 287; i++) fixedLit[i] = 8;
    const fixedDist = new Uint8Array(32).fill(5);
    const fixedLitTree = buildTree(fixedLit, 288);
    const fixedDistTree = buildTree(fixedDist, 32);
    const clOrder = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
    const lenBase = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
    const lenExtra = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const distBase = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
    const distExtra = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
    let out = new Uint8Array(Math.max(256, len * 2));
    let outPos = 0;
    const ensureCap = (add) => {
      if (outPos + add <= out.length) return;
      const next = new Uint8Array(Math.max(out.length * 2, outPos + add));
      next.set(out.subarray(0, outPos));
      out = next;
    };
    let bfinal = 0;
    while (!bfinal) {
      bfinal = readBits(1);
      const btype = readBits(2);
      if (btype === 0) {
        bitBuf = 0;
        bitCount = 0;
        if (bytePos + 4 > end) throw new Error("EOF");
        const blockLen = src[bytePos] | (src[bytePos + 1] << 8);
        const nlen = src[bytePos + 2] | (src[bytePos + 3] << 8);
        bytePos += 4;
        if ((blockLen ^ 0xFFFF) !== nlen || bytePos + blockLen > end) throw new Error("BadStored");
        ensureCap(blockLen);
        out.set(src.subarray(bytePos, bytePos + blockLen), outPos);
        outPos += blockLen;
        bytePos += blockLen;
        continue;
      }
      if (btype === 3) throw new Error("BadBtype");
      let litTree = fixedLitTree;
      let distTree = fixedDistTree;
      if (btype === 2) {
        const hlit = readBits(5) + 257;
        const hdist = readBits(5) + 1;
        const hclen = readBits(4) + 4;
        const clLens = new Uint8Array(19);
        for (let i = 0; i < hclen; i++) clLens[clOrder[i]] = readBits(3);
        const clTree = buildTree(clLens, 19);
        const total = hlit + hdist;
        const lens = new Uint8Array(total);
        let idx = 0;
        while (idx < total) {
          const sym = decodeSym(clTree);
          if (sym < 16) {
            lens[idx++] = sym;
          } else if (sym === 16) {
            const rep = 3 + readBits(2);
            const prev = idx > 0 ? lens[idx - 1] : 0;
            for (let r = 0; r < rep && idx < total; r++) lens[idx++] = prev;
          } else if (sym === 17) {
            const rep = 3 + readBits(3);
            idx += rep;
          } else {
            const rep = 11 + readBits(7);
            idx += rep;
          }
        }
        litTree = buildTree(lens.subarray(0, hlit), hlit);
        distTree = buildTree(lens.subarray(hlit), hdist);
      }
      while (true) {
        const sym = decodeSym(litTree);
        if (sym < 256) {
          ensureCap(1);
          out[outPos++] = sym;
        } else if (sym === 256) {
          break;
        } else {
          const li = sym - 257;
          const copyLen = lenBase[li] + readBits(lenExtra[li]);
          const di = decodeSym(distTree);
          const dist = distBase[di] + readBits(distExtra[di]);
          ensureCap(copyLen);
          for (let k = 0; k < copyLen; k++) {
            out[outPos] = out[outPos - dist];
            outPos++;
          }
        }
      }
    }
    return out.subarray(0, outPos);
  }

  async function inflateZlibBytes(bytes, expectedSize) {
    if (bytes.length < 6) return null;
    if (typeof DecompressionStream === "function" && typeof Blob === "function") {
      try {
        const ds = new DecompressionStream("deflate");
        const buf = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
        const out = new Uint8Array(buf);
        if (!expectedSize || out.length === expectedSize) return out;
      } catch (e) {}
    }
    try {
      const cmf = bytes[0];
      const flg = bytes[1];
      if ((cmf & 0x0F) !== 8 || (cmf * 256 + flg) % 31 !== 0) return null;
      const start = (flg & 0x20) !== 0 ? 6 : 2;
      const end = bytes.length - 4;
      if (start >= end) return null;
      const res = inflateRawBytes(bytes, start, end);
      if (expectedSize && res.length !== expectedSize) return null;
      return res;
    } catch (e) {
      return null;
    }
  }

  function decompressBrotliBytes(bytes, maxNeededLength) {
    const len = bytes.length;
    let bytePos = 0;
    let bitBuf = 0;
    let bitCount = 0;
    const fillBits = (n) => {
      while (bitCount < n) {
        if (bytePos >= len) {
          bitCount += 8;
          bytePos++;
        } else {
          bitBuf |= bytes[bytePos++] << bitCount;
          bitCount += 8;
        }
      }
    };
    const readBits = (n) => {
      if (n === 0) return 0;
      fillBits(n);
      const v = bitBuf & ((1 << n) - 1);
      bitBuf >>>= n;
      bitCount -= n;
      return v;
    };
    const peekBits15 = () => {
      fillBits(15);
      return bitBuf & 0x7FFF;
    };
    const alignByte = () => {
      const drop = bitCount & 7;
      bitBuf >>>= drop;
      bitCount -= drop;
      while (bitCount >= 8) {
        bitCount -= 8;
        bytePos--;
      }
    };
    const readWindowBits = () => {
      if (readBits(1) === 0) return 16;
      const v = readBits(3);
      if (v !== 0) return 17 + v;
      const v2 = readBits(3);
      if (v2 === 0) return 17;
      if (v2 === 1) return -1;
      return 8 + v2;
    };
    const buildPrefixTable = (lengths, alphabetSize) => {
      const counts = new Int32Array(16);
      let maxLen = 0;
      let nonZero = 0;
      let singleSym = 0;
      for (let i = 0; i < alphabetSize; i++) {
        const l = lengths[i];
        if (l > 0) {
          counts[l]++;
          if (l > maxLen) maxLen = l;
          nonZero++;
          singleSym = i;
        }
      }
      if (nonZero === 0) return null;
      if (nonZero === 1) return { single: singleSym, maxLen: 0, table: null, mask: 0 };
      const nextCode = new Int32Array(16);
      let code = 0;
      for (let b = 1; b <= maxLen; b++) {
        code = (code + counts[b - 1]) << 1;
        nextCode[b] = code;
      }
      const tableSize = 1 << maxLen;
      const table = new Int32Array(tableSize);
      table.fill(-1);
      for (let sym = 0; sym < alphabetSize; sym++) {
        const l = lengths[sym];
        if (l === 0) continue;
        const c = nextCode[l]++;
        let rev = 0;
        for (let b = 0; b < l; b++) rev = (rev << 1) | ((c >>> b) & 1);
        const step = 1 << l;
        const val = (sym << 5) | l;
        for (let idx = rev; idx < tableSize; idx += step) table[idx] = val;
      }
      return { single: -1, maxLen, table, mask: tableSize - 1 };
    };
    const readPrefixSymbol = (tree) => {
      if (tree.single >= 0) return tree.single;
      const bits = peekBits15();
      const entry = tree.table[bits & tree.mask];
      if (entry < 0) throw new Error("BadBrotliSym");
      const l = entry & 31;
      bitBuf >>>= l;
      bitCount -= l;
      return entry >>> 5;
    };
    const clOrder = [1, 2, 3, 4, 0, 5, 17, 6, 16, 7, 8, 9, 10, 11, 12, 13, 14, 15];
    const readCodeLengthSym = () => {
      const bits = readBits(2);
      if (bits === 0) return 0;
      if (bits === 2) return 4;
      if (bits === 1) return readBits(1) === 0 ? 3 : 2;
      return readBits(1) === 0 ? 1 : 5;
    };
    const readPrefixCode = (alphabetSize) => {
      let alphabetBits = 0;
      while ((1 << alphabetBits) < alphabetSize) alphabetBits++;
      const hspace = readBits(2);
      const lengths = new Uint8Array(alphabetSize);
      if (hspace === 1) {
        const nsym = readBits(2) + 1;
        const syms = new Int32Array(nsym);
        for (let i = 0; i < nsym; i++) {
          syms[i] = readBits(alphabetBits);
          if (syms[i] >= alphabetSize) throw new Error("BadSimpleSym");
        }
        if (nsym === 1) return { single: syms[0], maxLen: 0, table: null, mask: 0 };
        if (nsym === 2) {
          lengths[syms[0]] = 1;
          lengths[syms[1]] = 1;
        } else if (nsym === 3) {
          lengths[syms[0]] = 1;
          lengths[syms[1]] = 2;
          lengths[syms[2]] = 2;
        } else if (readBits(1) === 0) {
          lengths[syms[0]] = 2;
          lengths[syms[1]] = 2;
          lengths[syms[2]] = 2;
          lengths[syms[3]] = 2;
        } else {
          lengths[syms[0]] = 1;
          lengths[syms[1]] = 2;
          lengths[syms[2]] = 3;
          lengths[syms[3]] = 3;
        }
        return buildPrefixTable(lengths, alphabetSize);
      }
      const clLengths = new Uint8Array(18);
      let space = 32;
      let numCl = 0;
      for (let i = hspace; i < 18 && space > 0; i++) {
        const sym = clOrder[i];
        const l = readCodeLengthSym();
        clLengths[sym] = l;
        if (l !== 0) {
          space -= 32 >> l;
          numCl++;
        }
      }
      if (numCl !== 1 && space !== 0) throw new Error("BadCLSpace");
      const clTree = buildPrefixTable(clLengths, 18);
      let idx = 0;
      let prevLen = 8;
      let repeat = 0;
      let prevRepeatCode = 0;
      let totalSpace = 32768;
      while (idx < alphabetSize && totalSpace > 0) {
        const code = readPrefixSymbol(clTree);
        if (code < 16) {
          repeat = 0;
          lengths[idx++] = code;
          if (code !== 0) {
            prevLen = code;
            totalSpace -= 32768 >> code;
          }
        } else {
          const extraBits = code - 14;
          const val = code === 16 ? prevLen : 0;
          if (prevRepeatCode !== code) repeat = 0;
          const prevRep = repeat;
          if (repeat > 0) repeat = (repeat - 2) << extraBits;
          repeat += readBits(extraBits) + 3;
          const delta = repeat - prevRep;
          if (idx + delta > alphabetSize) throw new Error("OverflowCL");
          for (let r = 0; r < delta; r++) lengths[idx++] = val;
          if (val !== 0) totalSpace -= delta * (32768 >> val);
          prevRepeatCode = code;
        }
      }
      if (totalSpace !== 0) throw new Error("BadCodeSpace");
      return buildPrefixTable(lengths, alphabetSize);
    };
    const readBlockTypeCount = () => {
      if (readBits(1) === 0) return 1;
      const nbits = readBits(3);
      return 1 + (1 << nbits) + readBits(nbits);
    };
    const blkLenBase = [1, 5, 9, 13, 17, 25, 33, 41, 49, 65, 81, 97, 113, 145, 177, 209, 241, 305, 369, 497, 753, 1265, 2289, 4337, 8433, 16625];
    const blkLenExtra = [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 7, 8, 9, 10, 11, 12, 13, 24];
    const readBlockLength = (tree) => {
      const sym = readPrefixSymbol(tree);
      return blkLenBase[sym] + readBits(blkLenExtra[sym]);
    };
    const readContextMap = (mapSize) => {
      const ntrees = readBlockTypeCount();
      const map = new Uint8Array(mapSize);
      if (ntrees <= 1) return { ntrees: 1, map };
      const rleMax = readBits(1) ? readBits(4) + 1 : 0;
      const tree = readPrefixCode(ntrees + rleMax);
      let i = 0;
      while (i < mapSize) {
        const sym = readPrefixSymbol(tree);
        if (sym === 0) {
          map[i++] = 0;
        } else if (sym <= rleMax) {
          const reps = (1 << sym) + readBits(sym);
          for (let r = 0; r < reps && i < mapSize; r++) map[i++] = 0;
        } else {
          map[i++] = sym - rleMax;
        }
      }
      if (readBits(1)) {
        const mtf = new Uint8Array(ntrees);
        for (let k = 0; k < ntrees; k++) mtf[k] = k;
        for (let k = 0; k < mapSize; k++) {
          const idx = map[k];
          const val = mtf[idx];
          map[k] = val;
          if (idx > 0) {
            for (let j = idx; j > 0; j--) mtf[j] = mtf[j - 1];
            mtf[0] = val;
          }
        }
      }
      return { ntrees, map };
    };
    const insBase = [0, 1, 2, 3, 4, 5, 6, 8, 10, 14, 18, 26, 34, 50, 66, 98, 130, 194, 322, 578, 1090, 2114, 6210, 22594];
    const insExtra = [0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 8, 9, 10, 12, 14, 24];
    const copyBase = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 18, 22, 30, 38, 54, 70, 102, 134, 198, 326, 582, 1094, 2118];
    const copyExtra = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 8, 9, 10, 24];
    const insLut = [0, 0, 0, 0, 8, 8, 0, 8, 16, 16, 8];
    const copyLut = [0, 8, 0, 8, 0, 8, 16, 16, 0, 8, 16];
    const utf8Lut0 = new Uint8Array(256);
    const utf8Lut1 = new Uint8Array(256);
    for (let b = 0; b < 256; b++) {
      utf8Lut0[b] = b < 0x80 ? (b >= 0x41 && b <= 0x5A ? 2 : b >= 0x61 && b <= 0x7A ? 3 : b >= 0x30 && b <= 0x39 ? 1 : 0) : 4;
      if (b >= 0xC0 && b <= 0xDF) utf8Lut1[b] = 8;
      else if (b >= 0xE0 && b <= 0xEF) utf8Lut1[b] = 16;
      else if (b >= 0xF0) utf8Lut1[b] = 24;
      else utf8Lut1[b] = 0;
    }
    const signedLut = new Uint8Array(256);
    for (let b = 0; b < 256; b++) {
      const s = b < 128 ? b : b - 256;
      signedLut[b] = s === 0 ? 0 : s > 0 ? 1 + (b >>> 5) : 5 + ((b & 0x7F) >>> 5);
    }
    const signOffsets = [-1, 1, -2, 2, -3, 3, -1, 1, -2, 2, -3, 3];
    const baseIdxOffsets = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1];
    const distRing = [16, 15, 11, 4];
    let distRingIdx = 0;
    const wbits = readWindowBits();
    if (wbits < 0) return null;
    const maxBackward = (1 << wbits) - 16;
    let out = new Uint8Array(Math.max(1024, maxNeededLength || len * 2));
    let outPos = 0;
    const ensureOut = (add) => {
      if (outPos + add <= out.length) return;
      const next = new Uint8Array(Math.max(out.length * 2, outPos + add));
      next.set(out.subarray(0, outPos));
      out = next;
    };
    let isLast = 0;
    try {
      while (!isLast) {
        isLast = readBits(1);
        if (isLast && readBits(1)) break;
        const mnibblesCode = readBits(2);
        if (mnibblesCode === 3) {
          readBits(1);
          const skipBytes = readBits(2);
          const skipLen = skipBytes === 0 ? 0 : readBits(skipBytes * 8) + 1;
          alignByte();
          bytePos += skipLen;
          continue;
        }
        const mnibbles = mnibblesCode + 4;
        const mlen = readBits(mnibbles * 4) + 1;
        if (!isLast && readBits(1)) {
          alignByte();
          ensureOut(mlen);
          if (bytePos + mlen > len) return null;
          out.set(bytes.subarray(bytePos, bytePos + mlen), outPos);
          bytePos += mlen;
          outPos += mlen;
          if (maxNeededLength && outPos >= maxNeededLength) break;
          continue;
        }
        const numLitTypes = readBlockTypeCount();
        let litTypeTree = null;
        let litLenTree = null;
        let litType = 0;
        let prevLitType = 1;
        let litBlockRem = numLitTypes >= 2 ? 0 : 1 << 28;
        if (numLitTypes >= 2) {
          litTypeTree = readPrefixCode(numLitTypes + 2);
          litLenTree = readPrefixCode(26);
          litBlockRem = readBlockLength(litLenTree);
        }
        const numInsTypes = readBlockTypeCount();
        let insTypeTree = null;
        let insLenTree = null;
        let insType = 0;
        let prevInsType = 1;
        let insBlockRem = numInsTypes >= 2 ? 0 : 1 << 28;
        if (numInsTypes >= 2) {
          insTypeTree = readPrefixCode(numInsTypes + 2);
          insLenTree = readPrefixCode(26);
          insBlockRem = readBlockLength(insLenTree);
        }
        const numDistTypes = readBlockTypeCount();
        let distTypeTree = null;
        let distLenTree = null;
        let distType = 0;
        let prevDistType = 1;
        let distBlockRem = numDistTypes >= 2 ? 0 : 1 << 28;
        if (numDistTypes >= 2) {
          distTypeTree = readPrefixCode(numDistTypes + 2);
          distLenTree = readPrefixCode(26);
          distBlockRem = readBlockLength(distLenTree);
        }
        const npostfix = readBits(2);
        const ndirect = readBits(4) << npostfix;
        const contextModes = new Uint8Array(numLitTypes);
        for (let i = 0; i < numLitTypes; i++) contextModes[i] = readBits(2);
        const litCtx = readContextMap(numLitTypes * 64);
        const distCtx = readContextMap(numDistTypes * 4);
        const litTrees = new Array(litCtx.ntrees);
        for (let i = 0; i < litCtx.ntrees; i++) litTrees[i] = readPrefixCode(256);
        const insTrees = new Array(numInsTypes);
        for (let i = 0; i < numInsTypes; i++) insTrees[i] = readPrefixCode(704);
        const distAlphabet = 16 + ndirect + (48 << npostfix);
        const distTrees = new Array(distCtx.ntrees);
        for (let i = 0; i < distCtx.ntrees; i++) distTrees[i] = readPrefixCode(distAlphabet);
        const switchBlock = (cur, prev, numTypes, typeTree, lenTree) => {
          const sym = readPrefixSymbol(typeTree);
          let nextType;
          if (sym === 0) nextType = prev;
          else if (sym === 1) nextType = cur + 1 >= numTypes ? 0 : cur + 1;
          else nextType = sym - 2;
          return { type: nextType, prev: cur, rem: readBlockLength(lenTree) };
        };
        const metaEnd = outPos + mlen;
        while (outPos < metaEnd) {
          if (insBlockRem === 0) {
            const s = switchBlock(insType, prevInsType, numInsTypes, insTypeTree, insLenTree);
            insType = s.type;
            prevInsType = s.prev;
            insBlockRem = s.rem;
          }
          insBlockRem--;
          const cmd = readPrefixSymbol(insTrees[insType]);
          const block = cmd >>> 6;
          const insCode = insLut[block] + ((cmd >>> 3) & 7);
          const copyCode = copyLut[block] + (cmd & 7);
          const insertLen = insBase[insCode] + readBits(insExtra[insCode]);
          const copyLen = copyBase[copyCode] + readBits(copyExtra[copyCode]);
          const distZero = block < 2;
          ensureOut(insertLen + copyLen);
          for (let i = 0; i < insertLen && outPos < metaEnd; i++) {
            if (litBlockRem === 0) {
              const s = switchBlock(litType, prevLitType, numLitTypes, litTypeTree, litLenTree);
              litType = s.type;
              prevLitType = s.prev;
              litBlockRem = s.rem;
            }
            litBlockRem--;
            const p1 = outPos > 0 ? out[outPos - 1] : 0;
            const p2 = outPos > 1 ? out[outPos - 2] : 0;
            const mode = contextModes[litType];
            let ctxId;
            if (mode === 0) ctxId = p1 & 63;
            else if (mode === 1) ctxId = p1 >>> 2;
            else if (mode === 2) ctxId = utf8Lut0[p1] | utf8Lut1[p2];
            else ctxId = (signedLut[p1] << 3) | signedLut[p2];
            const treeIdx = litCtx.map[(litType << 6) + ctxId];
            out[outPos++] = readPrefixSymbol(litTrees[treeIdx]);
          }
          if (outPos >= metaEnd) break;
          if (maxNeededLength && outPos >= maxNeededLength) break;
          let dist;
          let pushRing = true;
          if (distZero) {
            dist = distRing[distRingIdx & 3];
            pushRing = false;
          } else {
            if (distBlockRem === 0) {
              const s = switchBlock(distType, prevDistType, numDistTypes, distTypeTree, distLenTree);
              distType = s.type;
              prevDistType = s.prev;
              distBlockRem = s.rem;
            }
            distBlockRem--;
            const dCtxId = copyLen > 4 ? 3 : copyLen - 2;
            const dTreeIdx = distCtx.map[(distType << 2) + dCtxId];
            const dSym = readPrefixSymbol(distTrees[dTreeIdx]);
            if (dSym < 4) {
              dist = distRing[(distRingIdx - dSym) & 3];
              if (dSym === 0) pushRing = false;
            } else if (dSym < 16) {
              dist = distRing[(distRingIdx - baseIdxOffsets[dSym - 4]) & 3] + signOffsets[dSym - 4];
              if (dist < 1) dist = 1;
            } else if (dSym < 16 + ndirect) {
              dist = dSym - 15;
            } else {
              const dCode = dSym - 16 - ndirect;
              const nbits = 1 + (dCode >>> (npostfix + 1));
              const hcode = dCode >>> npostfix;
              const lcode = dCode & ((1 << npostfix) - 1);
              const offset = ((2 + (hcode & 1)) << nbits) - 4;
              const extra = readBits(nbits);
              dist = ((offset + extra) << npostfix) + lcode + ndirect + 1;
            }
          }
          const maxAllowed = outPos < maxBackward ? outPos : maxBackward;
          if (dist > maxAllowed || dist <= 0) return null;
          if (pushRing) {
            distRingIdx = (distRingIdx + 1) & 3;
            distRing[distRingIdx] = dist;
          }
          for (let k = 0; k < copyLen; k++) {
            out[outPos] = out[outPos - dist];
            outPos++;
          }
          if (maxNeededLength && outPos >= maxNeededLength) break;
        }
        if (maxNeededLength && outPos >= maxNeededLength) break;
      }
    } catch (e) {
      return null;
    }
    return out.subarray(0, outPos);
  }

  async function decompressWoff2Stream(bytes, maxNeededLength) {
    if (typeof DecompressionStream === "function" && typeof Blob === "function") {
      try {
        const ds = new DecompressionStream("brotli");
        const buf = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
        return new Uint8Array(buf);
      } catch (e) {}
    }
    return decompressBrotliBytes(bytes, maxNeededLength);
  }

  async function extractSfntTablesFromBytes(bytes, formatHint) {
    if (!bytes || bytes.length < 12) return null;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const readTag = (pos) =>
      String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]);
    const magic = dv.getUint32(0, false);
    const needed = { head: true, cmap: true, kern: true, GPOS: true };
    const out = {};

    if (magic === 0x774F4646 || formatHint === "woff" && magic === 0x774F4646) {
      if (bytes.length < 44) return null;
      const numTables = dv.getUint16(12, false);
      if (44 + numTables * 20 > bytes.length) return null;
      const tasks = [];
      for (let i = 0; i < numTables; i++) {
        const p = 44 + i * 20;
        const tag = readTag(p);
        if (!needed[tag]) continue;
        const offset = dv.getUint32(p + 4, false);
        const compLen = dv.getUint32(p + 8, false);
        const origLen = dv.getUint32(p + 12, false);
        if (offset + compLen > bytes.length) continue;
        const slice = bytes.subarray(offset, offset + compLen);
        if (compLen === origLen) {
          out[tag] = slice;
        } else if (compLen < origLen) {
          tasks.push(
            inflateZlibBytes(slice, origLen).then((dec) => {
              if (dec) out[tag] = dec;
            })
          );
        }
      }
      if (tasks.length) await Promise.all(tasks);
      return out.head && out.cmap ? out : null;
    }

    if (magic === 0x774F4632) {
      if (bytes.length < 48) return null;
      const knownTags = [
        "cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post",
        "cvt ", "fpgm", "glyf", "loca", "prep", "CFF ", "VORG", "EBDT",
        "EBLC", "gasp", "hdmx", "kern", "LTSH", "PCLT", "VDMX", "vhea",
        "vmtx", "BASE", "GDEF", "GPOS", "GSUB", "EBSC", "JSTF", "MATH",
        "CBDT", "CBLC", "COLR", "CPAL", "SVG ", "sbix", "acnt", "avar",
        "bdat", "bloc", "bsln", "cvar", "fdsc", "feat", "fmtx", "fvar",
        "gvar", "hsty", "just", "lcar", "mort", "morx", "opbd", "prop",
        "trak", "Zapf", "Silf", "Glat", "Gloc", "Feat", "Sill",
      ];
      const flavor = dv.getUint32(4, false);
      const numTables = dv.getUint16(12, false);
      const totalCompressedSize = dv.getUint32(20, false);
      let pos = 48;
      const readUIntBase128 = () => {
        let accum = 0;
        for (let i = 0; i < 5; i++) {
          if (pos >= bytes.length) return -1;
          const b = bytes[pos++];
          if (i === 0 && b === 0x80) return -1;
          if ((accum & 0xFE000000) !== 0) return -1;
          accum = (accum << 7) | (b & 0x7F);
          if ((b & 0x80) === 0) return accum;
        }
        return -1;
      };
      const read255UShort = () => {
        if (pos >= bytes.length) return -1;
        const code = bytes[pos++];
        if (code === 253) {
          if (pos + 2 > bytes.length) return -1;
          const v = (bytes[pos] << 8) | bytes[pos + 1];
          pos += 2;
          return v;
        }
        if (code === 254) {
          if (pos >= bytes.length) return -1;
          return bytes[pos++] + 506;
        }
        if (code === 255) {
          if (pos >= bytes.length) return -1;
          return bytes[pos++] + 253;
        }
        return code;
      };
      let streamOffset = 0;
      const targets = {};
      let maxNeededEnd = 0;
      for (let i = 0; i < numTables; i++) {
        if (pos >= bytes.length) return null;
        const flags = bytes[pos++];
        const knownIdx = flags & 63;
        const xformVer = (flags >>> 6) & 3;
        let tag;
        if (knownIdx === 63) {
          if (pos + 4 > bytes.length) return null;
          tag = readTag(pos);
          pos += 4;
        } else if (knownIdx < knownTags.length) {
          tag = knownTags[knownIdx];
        } else {
          return null;
        }
        const origLength = readUIntBase128();
        if (origLength < 0) return null;
        const hasTransform =
          knownIdx === 10 || knownIdx === 11 ? xformVer === 0 : xformVer !== 0;
        let storedLength = origLength;
        if (hasTransform) {
          storedLength = readUIntBase128();
          if (storedLength < 0) return null;
        }
        if (needed[tag] && !hasTransform) {
          targets[tag] = { offset: streamOffset, length: storedLength };
          if (streamOffset + storedLength > maxNeededEnd) {
            maxNeededEnd = streamOffset + storedLength;
          }
        }
        streamOffset += storedLength;
      }
      if (flavor === 0x74746366) {
        if (pos + 4 > bytes.length) return null;
        pos += 4;
        const numFonts = read255UShort();
        if (numFonts < 0) return null;
        for (let f = 0; f < numFonts; f++) {
          const fTables = read255UShort();
          if (fTables < 0 || pos + 4 > bytes.length) return null;
          pos += 4;
          for (let t = 0; t < fTables; t++) {
            if (read255UShort() < 0) return null;
          }
        }
      }
      if (!targets.head || !targets.cmap || (!targets.kern && !targets.GPOS)) return null;
      if (pos + totalCompressedSize > bytes.length) return null;
      const compSlice = bytes.subarray(pos, pos + totalCompressedSize);
      const decompressed = await decompressWoff2Stream(compSlice, maxNeededEnd);
      if (!decompressed || decompressed.length < maxNeededEnd) return null;
      for (const tag of Object.keys(targets)) {
        const t = targets[tag];
        out[tag] = decompressed.subarray(t.offset, t.offset + t.length);
      }
      return out.head && out.cmap ? out : null;
    }

    let sfntOffset = 0;
    if (magic === 0x74746366) {
      if (bytes.length < 16) return null;
      const numFonts = dv.getUint32(8, false);
      if (numFonts === 0) return null;
      sfntOffset = dv.getUint32(12, false);
    }
    if (sfntOffset + 12 > bytes.length) return null;
    const sfntVer = dv.getUint32(sfntOffset, false);
    if (
      sfntVer !== 0x00010000 &&
      sfntVer !== 0x4F54544F &&
      sfntVer !== 0x74727565 &&
      sfntVer !== 0x74797031
    ) {
      return null;
    }
    const numTables = dv.getUint16(sfntOffset + 4, false);
    if (sfntOffset + 12 + numTables * 16 > bytes.length) return null;
    for (let i = 0; i < numTables; i++) {
      const p = sfntOffset + 12 + i * 16;
      const tag = readTag(p);
      if (!needed[tag]) continue;
      const offset = dv.getUint32(p + 8, false);
      const length = dv.getUint32(p + 12, false);
      if (offset + length > bytes.length) continue;
      out[tag] = bytes.subarray(offset, offset + length);
    }
    return out.head && out.cmap ? out : null;
  }

  async function parseFontKerningTables(bytes, formatHint) {
    try {
      const tables = await extractSfntTablesFromBytes(bytes, formatHint);
      if (!tables || !tables.head || !tables.cmap) return null;
      const head = tables.head;
      if (head.length < 20) return null;
      const headDv = new DataView(head.buffer, head.byteOffset, head.byteLength);
      const unitsPerEm = headDv.getUint16(18, false);
      if (!unitsPerEm) return null;

      const cmap = tables.cmap;
      if (cmap.length < 4) return null;
      const cmapDv = new DataView(cmap.buffer, cmap.byteOffset, cmap.byteLength);
      const numSubtables = cmapDv.getUint16(2, false);
      if (4 + numSubtables * 8 > cmap.length) return null;
      let chosenOffset = -1;
      let chosenPriority = -1;
      for (let i = 0; i < numSubtables; i++) {
        const p = 4 + i * 8;
        const pid = cmapDv.getUint16(p, false);
        const eid = cmapDv.getUint16(p + 2, false);
        const off = cmapDv.getUint32(p + 4, false);
        if (off + 4 > cmap.length) continue;
        const fmt = cmapDv.getUint16(off, false);
        let prio = -1;
        if (fmt === 12 && ((pid === 3 && eid === 10) || (pid === 0 && (eid === 4 || eid === 6)))) prio = 4;
        else if (fmt === 4 && ((pid === 3 && eid === 1) || (pid === 0 && eid <= 3))) prio = 3;
        else if (fmt === 12 && pid === 0) prio = 2;
        else if (fmt === 6 && pid === 0) prio = 1;
        else if (fmt === 0 && pid === 1 && eid === 0) prio = 0;
        if (prio > chosenPriority) {
          chosenPriority = prio;
          chosenOffset = off;
        }
      }
      if (chosenOffset < 0) return null;

      const glyphToCps = new Map();
      const coveredSet = new Set();
      const addMap = (gid, cp) => {
        if (gid === 0 || cp > 0x10FFFF) return;
        coveredSet.add(cp);
        const prev = glyphToCps.get(gid);
        if (prev === undefined) glyphToCps.set(gid, cp);
        else if (typeof prev === "number") {
          if (prev !== cp) glyphToCps.set(gid, [prev, cp]);
        } else if (prev.indexOf(cp) === -1) {
          prev.push(cp);
        }
      };

      const subFmt = cmapDv.getUint16(chosenOffset, false);
      if (subFmt === 4) {
        if (chosenOffset + 14 > cmap.length) return null;
        const segCount = cmapDv.getUint16(chosenOffset + 6, false) >>> 1;
        const endOff = chosenOffset + 14;
        const startOff = endOff + segCount * 2 + 2;
        const deltaOff = startOff + segCount * 2;
        const rangeOff = deltaOff + segCount * 2;
        if (rangeOff + segCount * 2 > cmap.length) return null;
        for (let s = 0; s < segCount; s++) {
          const endCode = cmapDv.getUint16(endOff + s * 2, false);
          const startCode = cmapDv.getUint16(startOff + s * 2, false);
          if (startCode === 0xFFFF && endCode === 0xFFFF) break;
          const idDelta = cmapDv.getInt16(deltaOff + s * 2, false);
          const idRangeOffset = cmapDv.getUint16(rangeOff + s * 2, false);
          for (let cp = startCode; cp <= endCode; cp++) {
            let gid;
            if (idRangeOffset === 0) {
              gid = (cp + idDelta) & 0xFFFF;
            } else {
              const addr = rangeOff + s * 2 + idRangeOffset + (cp - startCode) * 2;
              if (addr + 2 > cmap.length) break;
              gid = cmapDv.getUint16(addr, false);
              if (gid !== 0) gid = (gid + idDelta) & 0xFFFF;
            }
            if (gid !== 0) addMap(gid, cp);
          }
        }
      } else if (subFmt === 12) {
        if (chosenOffset + 16 > cmap.length) return null;
        const numGroups = cmapDv.getUint32(chosenOffset + 12, false);
        if (chosenOffset + 16 + numGroups * 12 > cmap.length) return null;
        for (let g = 0; g < numGroups; g++) {
          const p = chosenOffset + 16 + g * 12;
          const startCp = cmapDv.getUint32(p, false);
          const endCp = cmapDv.getUint32(p + 4, false);
          const startGid = cmapDv.getUint32(p + 8, false);
          const limit = endCp > 0x10FFFF ? 0x10FFFF : endCp;
          for (let cp = startCp; cp <= limit; cp++) {
            addMap(startGid + (cp - startCp), cp);
          }
        }
      } else if (subFmt === 6) {
        const firstCode = cmapDv.getUint16(chosenOffset + 6, false);
        const entryCount = cmapDv.getUint16(chosenOffset + 8, false);
        for (let i = 0; i < entryCount && chosenOffset + 10 + i * 2 + 2 <= cmap.length; i++) {
          addMap(cmapDv.getUint16(chosenOffset + 10 + i * 2, false), firstCode + i);
        }
      } else if (subFmt === 0) {
        for (let i = 0; i < 256 && chosenOffset + 6 + i < cmap.length; i++) {
          addMap(cmap[chosenOffset + 6 + i], i);
        }
      }

      const directPairs = new Map();
      const recordDirect = (g1, g2, val) => {
        const c1 = glyphToCps.get(g1);
        const c2 = glyphToCps.get(g2);
        if (c1 === undefined || c2 === undefined) return;
        const em = val / unitsPerEm;
        const pushOne = (cp1, cp2) => {
          let inner = directPairs.get(cp1);
          if (!inner) {
            inner = new Map();
            directPairs.set(cp1, inner);
          }
          if (!inner.has(cp2)) inner.set(cp2, em);
        };
        if (typeof c1 === "number") {
          if (typeof c2 === "number") pushOne(c1, c2);
          else for (let j = 0; j < c2.length; j++) pushOne(c1, c2[j]);
        } else {
          for (let i = 0; i < c1.length; i++) {
            if (typeof c2 === "number") pushOne(c1[i], c2);
            else for (let j = 0; j < c2.length; j++) pushOne(c1[i], c2[j]);
          }
        }
      };

      const classTables = [];
      let gposFound = false;

      if (tables.GPOS && tables.GPOS.length >= 10) {
        const gpos = tables.GPOS;
        const gdv = new DataView(gpos.buffer, gpos.byteOffset, gpos.byteLength);
        const featureListOff = gdv.getUint16(6, false);
        const lookupListOff = gdv.getUint16(8, false);
        const kernLookups = new Set();
        if (featureListOff > 0 && featureListOff + 2 <= gpos.length) {
          const fCount = gdv.getUint16(featureListOff, false);
          for (let i = 0; i < fCount && featureListOff + 2 + (i + 1) * 6 <= gpos.length; i++) {
            const fp = featureListOff + 2 + i * 6;
            const tag = String.fromCharCode(gpos[fp], gpos[fp + 1], gpos[fp + 2], gpos[fp + 3]);
            if (tag === "kern") {
              const fOff = featureListOff + gdv.getUint16(fp + 4, false);
              if (fOff + 4 <= gpos.length) {
                const lCount = gdv.getUint16(fOff + 2, false);
                for (let k = 0; k < lCount && fOff + 4 + k * 2 + 2 <= gpos.length; k++) {
                  kernLookups.add(gdv.getUint16(fOff + 4 + k * 2, false));
                }
              }
            }
          }
        }
        const readCoverage = (covOff) => {
          if (covOff <= 0 || covOff + 4 > gpos.length) return [];
          const fmt = gdv.getUint16(covOff, false);
          const count = gdv.getUint16(covOff + 2, false);
          const glyphs = [];
          if (fmt === 1) {
            for (let i = 0; i < count && covOff + 4 + i * 2 + 2 <= gpos.length; i++) {
              glyphs.push(gdv.getUint16(covOff + 4 + i * 2, false));
            }
          } else if (fmt === 2) {
            for (let i = 0; i < count && covOff + 4 + i * 6 + 6 <= gpos.length; i++) {
              const p = covOff + 4 + i * 6;
              const startG = gdv.getUint16(p, false);
              const endG = gdv.getUint16(p + 2, false);
              for (let g = startG; g <= endG; g++) glyphs.push(g);
            }
          }
          return glyphs;
        };
        const readClassDef = (cdOff) => {
          const map = new Map();
          if (cdOff <= 0 || cdOff + 4 > gpos.length) return map;
          const fmt = gdv.getUint16(cdOff, false);
          if (fmt === 1 && cdOff + 6 <= gpos.length) {
            const startG = gdv.getUint16(cdOff + 2, false);
            const count = gdv.getUint16(cdOff + 4, false);
            for (let i = 0; i < count && cdOff + 6 + i * 2 + 2 <= gpos.length; i++) {
              const c = gdv.getUint16(cdOff + 6 + i * 2, false);
              if (c !== 0) map.set(startG + i, c);
            }
          } else if (fmt === 2) {
            const count = gdv.getUint16(cdOff + 2, false);
            for (let i = 0; i < count && cdOff + 4 + i * 6 + 6 <= gpos.length; i++) {
              const p = cdOff + 4 + i * 6;
              const startG = gdv.getUint16(p, false);
              const endG = gdv.getUint16(p + 2, false);
              const c = gdv.getUint16(p + 4, false);
              if (c !== 0) {
                for (let g = startG; g <= endG; g++) map.set(g, c);
              }
            }
          }
          return map;
        };
        const vrSize = (vf) => {
          let n = 0;
          for (let b = 0; b < 8; b++) if ((vf >>> b) & 1) n += 2;
          return n;
        };
        const readXAdv = (off, vf) => {
          if ((vf & 0x0004) === 0) return 0;
          const skip = ((vf & 1) ? 2 : 0) + ((vf & 2) ? 2 : 0);
          return off + skip + 2 <= gpos.length ? gdv.getInt16(off + skip, false) : 0;
        };
        if (lookupListOff > 0 && lookupListOff + 2 <= gpos.length && kernLookups.size > 0) {
          const lookupCount = gdv.getUint16(lookupListOff, false);
          const sortedLookups = Array.from(kernLookups).sort((a, b) => a - b);
          for (const li of sortedLookups) {
            if (li >= lookupCount || lookupListOff + 2 + li * 2 + 2 > gpos.length) continue;
            const lOff = lookupListOff + gdv.getUint16(lookupListOff + 2 + li * 2, false);
            if (lOff + 6 > gpos.length) continue;
            const lType = gdv.getUint16(lOff, false);
            const subCount = gdv.getUint16(lOff + 4, false);
            for (let s = 0; s < subCount && lOff + 6 + s * 2 + 2 <= gpos.length; s++) {
              let sOff = lOff + gdv.getUint16(lOff + 6 + s * 2, false);
              let effType = lType;
              if (effType === 9 && sOff + 8 <= gpos.length) {
                effType = gdv.getUint16(sOff + 2, false);
                sOff += gdv.getUint32(sOff + 4, false);
              }
              if (effType !== 2 || sOff + 8 > gpos.length) continue;
              const posFmt = gdv.getUint16(sOff, false);
              const covOff = sOff + gdv.getUint16(sOff + 2, false);
              const vf1 = gdv.getUint16(sOff + 4, false);
              const vf2 = gdv.getUint16(sOff + 6, false);
              const s1 = vrSize(vf1);
              const s2 = vrSize(vf2);
              if (posFmt === 1 && sOff + 10 <= gpos.length) {
                const pairSetCount = gdv.getUint16(sOff + 8, false);
                const covGlyphs = readCoverage(covOff);
                const recSize = 2 + s1 + s2;
                const count = Math.min(pairSetCount, covGlyphs.length);
                for (let i = 0; i < count && sOff + 10 + i * 2 + 2 <= gpos.length; i++) {
                  const g1 = covGlyphs[i];
                  if (!glyphToCps.has(g1)) continue;
                  const psOff = sOff + gdv.getUint16(sOff + 10 + i * 2, false);
                  if (psOff + 2 > gpos.length) continue;
                  const pvCount = gdv.getUint16(psOff, false);
                  for (let j = 0; j < pvCount && psOff + 2 + (j + 1) * recSize <= gpos.length; j++) {
                    const rOff = psOff + 2 + j * recSize;
                    const g2 = gdv.getUint16(rOff, false);
                    if (!glyphToCps.has(g2)) continue;
                    const val = readXAdv(rOff + 2, vf1) + readXAdv(rOff + 2 + s1, vf2);
                    if (val !== 0) {
                      recordDirect(g1, g2, val);
                      gposFound = true;
                    }
                  }
                }
              } else if (posFmt === 2 && sOff + 16 <= gpos.length) {
                const cd1Off = sOff + gdv.getUint16(sOff + 8, false);
                const cd2Off = sOff + gdv.getUint16(sOff + 10, false);
                const c1Count = gdv.getUint16(sOff + 12, false);
                const c2Count = gdv.getUint16(sOff + 14, false);
                const recSize = s1 + s2;
                const matOff = sOff + 16;
                if (c1Count > 0 && c2Count > 0 && recSize > 0 && matOff + c1Count * c2Count * recSize <= gpos.length) {
                  const covGlyphs = readCoverage(covOff);
                  const cd1 = readClassDef(cd1Off);
                  const cd2 = readClassDef(cd2Off);
                  const nonZeroRow = new Uint8Array(c1Count);
                  const nonZeroCol = new Uint8Array(c2Count);
                  let nonZeroCount = 0;
                  for (let c1 = 0; c1 < c1Count; c1++) {
                    for (let c2 = 0; c2 < c2Count; c2++) {
                      const rOff = matOff + (c1 * c2Count + c2) * recSize;
                      const val = readXAdv(rOff, vf1) + readXAdv(rOff + s1, vf2);
                      if (val !== 0) {
                        nonZeroRow[c1] = 1;
                        nonZeroCol[c2] = 1;
                        nonZeroCount++;
                      }
                    }
                  }
                  if (nonZeroCount > 0) {
                    const leftChars = [];
                    const leftClasses = [];
                    for (let i = 0; i < covGlyphs.length; i++) {
                      const g = covGlyphs[i];
                      const c = cd1.get(g) || 0;
                      if (c >= c1Count || !nonZeroRow[c]) continue;
                      const cps = glyphToCps.get(g);
                      if (cps === undefined) continue;
                      if (typeof cps === "number") {
                        leftChars.push(cps);
                        leftClasses.push(c);
                      } else {
                        for (let k = 0; k < cps.length; k++) {
                          leftChars.push(cps[k]);
                          leftClasses.push(c);
                        }
                      }
                    }
                    const rightChars = [];
                    const rightClasses = [];
                    for (const [g, c] of cd2) {
                      if (c >= c2Count || !nonZeroCol[c]) continue;
                      const cps = glyphToCps.get(g);
                      if (cps === undefined) continue;
                      if (typeof cps === "number") {
                        rightChars.push(cps);
                        rightClasses.push(c);
                      } else {
                        for (let k = 0; k < cps.length; k++) {
                          rightChars.push(cps[k]);
                          rightClasses.push(c);
                        }
                      }
                    }
                    if (leftChars.length > 0 && (rightChars.length > 0 || nonZeroCol[0])) {
                      const totalCells = c1Count * c2Count;
                      if (totalCells <= 262144) {
                        const matrix = new Float32Array(totalCells);
                        for (let c1 = 0; c1 < c1Count; c1++) {
                          for (let c2 = 0; c2 < c2Count; c2++) {
                            const rOff = matOff + (c1 * c2Count + c2) * recSize;
                            const val = readXAdv(rOff, vf1) + readXAdv(rOff + s1, vf2);
                            if (val !== 0) matrix[c1 * c2Count + c2] = val / unitsPerEm;
                          }
                        }
                        classTables.push({
                          leftChars: new Uint32Array(leftChars),
                          leftClasses: new Uint16Array(leftClasses),
                          rightChars: new Uint32Array(rightChars),
                          rightClasses: new Uint16Array(rightClasses),
                          c2Count,
                          hasCol0: nonZeroCol[0] === 1,
                          matrix,
                        });
                      } else {
                        const spC1 = [];
                        const spC2 = [];
                        const spVal = [];
                        for (let c1 = 0; c1 < c1Count; c1++) {
                          for (let c2 = 0; c2 < c2Count; c2++) {
                            const rOff = matOff + (c1 * c2Count + c2) * recSize;
                            const val = readXAdv(rOff, vf1) + readXAdv(rOff + s1, vf2);
                            if (val !== 0) {
                              spC1.push(c1);
                              spC2.push(c2);
                              spVal.push(val / unitsPerEm);
                            }
                          }
                        }
                        classTables.push({
                          leftChars: new Uint32Array(leftChars),
                          leftClasses: new Uint16Array(leftClasses),
                          rightChars: new Uint32Array(rightChars),
                          rightClasses: new Uint16Array(rightClasses),
                          c2Count,
                          hasCol0: nonZeroCol[0] === 1,
                          spC1: new Uint16Array(spC1),
                          spC2: new Uint16Array(spC2),
                          spVal: new Float32Array(spVal),
                        });
                      }
                      gposFound = true;
                    }
                  }
                }
              }
            }
          }
        }
      }

      if (!gposFound && tables.kern && tables.kern.length >= 4) {
        const kern = tables.kern;
        const kdv = new DataView(kern.buffer, kern.byteOffset, kern.byteLength);
        const version = kdv.getUint16(0, false);
        if (version === 0) {
          const nTables = kdv.getUint16(2, false);
          let pos = 4;
          for (let t = 0; t < nTables && pos + 6 <= kern.length; t++) {
            const subLen = kdv.getUint16(pos + 2, false);
            const cov = kdv.getUint16(pos + 4, false);
            const fmt = cov >>> 8;
            const isHoriz = (cov & 1) !== 0;
            const isMin = (cov & 2) !== 0;
            const isCross = (cov & 4) !== 0;
            if (isHoriz && !isMin && !isCross && fmt === 0 && pos + 14 <= kern.length) {
              const nPairs = kdv.getUint16(pos + 6, false);
              let p = pos + 14;
              for (let i = 0; i < nPairs && p + 6 <= kern.length; i++, p += 6) {
                const g1 = kdv.getUint16(p, false);
                const g2 = kdv.getUint16(p + 2, false);
                const val = kdv.getInt16(p + 4, false);
                if (val !== 0) recordDirect(g1, g2, val);
              }
            }
            pos += subLen > 6 ? subLen : 6;
          }
        } else if (kern.length >= 8 && kdv.getUint32(0, false) === 0x00010000) {
          const nTables = kdv.getUint32(4, false);
          let pos = 8;
          for (let t = 0; t < nTables && pos + 8 <= kern.length; t++) {
            const subLen = kdv.getUint32(pos, false);
            const cov = kdv.getUint16(pos + 4, false);
            const fmt = cov & 0xFF;
            const isVert = (cov & 0x8000) !== 0;
            const isCross = (cov & 0x4000) !== 0;
            const isVar = (cov & 0x2000) !== 0;
            if (!isVert && !isCross && !isVar && fmt === 0 && pos + 16 <= kern.length) {
              const nPairs = kdv.getUint16(pos + 8, false);
              let p = pos + 16;
              for (let i = 0; i < nPairs && p + 6 <= kern.length; i++, p += 6) {
                const g1 = kdv.getUint16(p, false);
                const g2 = kdv.getUint16(p + 2, false);
                const val = kdv.getInt16(p + 4, false);
                if (val !== 0) recordDirect(g1, g2, val);
              }
            }
            pos += subLen > 8 ? subLen : 8;
          }
        }
      }

      let directCount = 0;
      for (const inner of directPairs.values()) directCount += inner.size;
      const directLeft = new Uint32Array(directCount);
      const directRight = new Uint32Array(directCount);
      const directKern = new Float32Array(directCount);
      let dIdx = 0;
      for (const [cp1, inner] of directPairs) {
        for (const [cp2, em] of inner) {
          directLeft[dIdx] = cp1;
          directRight[dIdx] = cp2;
          directKern[dIdx] = em;
          dIdx++;
        }
      }
      const coveredArr = Array.from(coveredSet);
      coveredArr.sort((a, b) => a - b);
      const coveredCps = new Uint32Array(coveredArr);
      return {
        directLeft,
        directRight,
        directKern,
        classTables,
        coveredCps,
        hasPairs: directCount > 0 || classTables.length > 0,
      };
    } catch (e) {
      return null;
    }
  }

  async function extractFaceKerningFromSource(face, prefetchedUrl, prefetchedBuffer) {
    const candidates = parseFontSrcCandidates(face && face.src);
    for (const candidate of candidates) {
      let bytes = null;
      try {
        if (
          prefetchedBuffer &&
          prefetchedBuffer.byteLength > 0 &&
          prefetchedUrl === candidate.url
        ) {
          bytes = new Uint8Array(prefetchedBuffer);
        } else if (candidate.url.slice(0, 5).toLowerCase() === "data:") {
          const b64 = candidate.url.match(/;base64,(.+)$/i);
          if (b64) bytes = decodeBase64ToBytes(b64[1]);
          else if (typeof fetch === "function") {
            const res = await fetch(candidate.url);
            if (res.ok) bytes = new Uint8Array(await res.arrayBuffer());
          }
        } else if (typeof fetch === "function") {
          const res = await fetch(candidate.url);
          if (res.ok) bytes = new Uint8Array(await res.arrayBuffer());
        }
      } catch (e) {
        bytes = null;
      }
      if (!bytes || bytes.length < 12) continue;
      const parsed = await parseFontKerningTables(bytes, candidate.format);
      if (parsed) {
        const [weightMin, weightMax] = parseCssWeightRange(face.weight);
        return {
          weightMin,
          weightMax,
          style: normalizeCssFontStyle(face.style),
          data: parsed,
        };
      }
    }
    return null;
  }

  function glyphWorkerMain() {
    const measureCtx = new OffscreenCanvas(1, 1).getContext("2d");
    const rasterCanvas = new OffscreenCanvas(1, 1);
    const rasterCtx = rasterCanvas.getContext("2d");
    const genericFamilies = ["serif", "sans-serif", "monospace"];
    const probeText = "AaBbGgQqWwZz01@#";
    try {
      measureCtx.textRendering = "optimizeLegibility";
    } catch (e) {}

    function primaryFamily(css) {
      const match = /^"[^"]*"/.exec(css);
      return match ? match[0] : css;
    }

    function probeWidth(family) {
      measureCtx.font = "16px " + family;
      return measureCtx.measureText(probeText).width;
    }

    function fontIsRendering(id) {
      const quoted = '"' + id + '"';
      for (const generic of genericFamilies) {
        if (
          Math.abs(probeWidth(quoted + ", " + generic) - probeWidth(generic)) >
          0.5
        )
          return true;
      }
      return false;
    }

    const fontFaceEntries = new Map();

    function collectTransferables(faces) {
      const seen = new Set();
      const transfer = [];
      const addBuf = (arr) => {
        if (arr && arr.buffer && !seen.has(arr.buffer)) {
          seen.add(arr.buffer);
          transfer.push(arr.buffer);
        }
      };
      for (const face of faces) {
        const d = face.data;
        if (!d) continue;
        addBuf(d.directLeft);
        addBuf(d.directRight);
        addBuf(d.directKern);
        addBuf(d.coveredCps);
        for (const ct of d.classTables) {
          addBuf(ct.leftChars);
          addBuf(ct.leftClasses);
          addBuf(ct.rightChars);
          addBuf(ct.rightClasses);
          addBuf(ct.matrix);
          addBuf(ct.spC1);
          addBuf(ct.spC2);
          addBuf(ct.spVal);
        }
      }
      return transfer;
    }

    async function extractWorkerFontKerning(fontId, append) {
      const entries = fontFaceEntries.get(fontId);
      if (!entries || !entries.length) return;
      const anyLoaded = entries.some(
        (e) => e.fontFace && e.fontFace.status === "loaded"
      );
      const targets = entries.filter(
        (e) =>
          !e.parsed &&
          (!anyLoaded || !e.fontFace || e.fontFace.status === "loaded")
      );
      if (!targets.length) return;
      const parsedFaces = [];
      for (const entry of targets) {
        entry.parsed = true;
        const buf = entry.buffer;
        entry.buffer = null;
        const res = await extractFaceKerningFromSource(
          entry.descriptor,
          entry.prefetchedUrl,
          buf
        );
        if (res) parsedFaces.push(res);
      }
      if (!parsedFaces.length && append) return;
      const transfer = collectTransferables(parsedFaces);
      self.postMessage(
        {
          t: "fontKerning",
          id: fontId,
          faces: parsedFaces,
          append: !!append,
        },
        transfer
      );
    }

    async function registerFont(message) {
      let added = 0;
      const entries = [];
      for (const face of message.faces) {
        // decode base64-encoded font data to fix Edge crashes
        // small performance cost, sadly, but it's better than nothing
        // also thank you doodles :D
        const urlMatch = face.src.match(
          /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/i
        );
        const firstUrl = urlMatch
          ? urlMatch[1] !== undefined
            ? urlMatch[1]
            : urlMatch[2] !== undefined
              ? urlMatch[2]
              : urlMatch[3]
          : null;
        const base64 = face.src.match(/;base64,([^"')]+)/)?.[1];
        const source = base64 ? decodeBase64ToBytes(base64).buffer : face.src;

        let fontFace = null;
        try {
          fontFace = new FontFace(message.id, source, {
            weight: face.weight,
            style: face.style,
            stretch: face.stretch,
            unicodeRange: face.unicodeRange,
          });
          fontFace.loaded.catch(() => {});
          self.fonts.add(fontFace);
          added++;
        } catch (e) {}
        entries.push({
          descriptor: face,
          fontFace,
          prefetchedUrl: base64 ? firstUrl : null,
          buffer: source instanceof ArrayBuffer ? source : null,
          parsed: !!message.skipKerning,
        });
      }
      fontFaceEntries.set(message.id, entries);
      let ok = false;
      if (message.faces.length === 0) {
        ok = fontIsRendering(message.id);
      } else if (added > 0) {
        const spec = '16px "' + message.id + '"';
        try {
          await self.fonts.load(spec, "M");
        } catch (e) {}
        ok = self.fonts.check(spec, "M") && fontIsRendering(message.id);
      }
      self.postMessage({
        t: "fontStatus",
        id: message.id,
        ok,
      });
      if (!message.skipKerning && entries.length) {
        extractWorkerFontKerning(message.id, false);
      }
    }

    async function checkFontCoverage(message) {
      if (!message.chars) return;
      const spec = '16px "' + message.id + '"';
      try {
        await self.fonts.load(spec, message.chars);
      } catch (e) {}
      extractWorkerFontKerning(message.id, true);
    }

    async function rasterBatch(message) {
      const startedAt = performance.now();
      const results = [];
      const transfer = [];
      try {
        const loads = new Map();
        for (const item of message.items) {
          const spec =
            item.style + " " + item.weight + " 16px " + primaryFamily(item.css);
          loads.set(spec, (loads.get(spec) || "") + item.char);
        }
        const failedSpecs = new Set();
        await Promise.all(
          Array.from(loads, async ([spec, chars]) => {
            try {
              await self.fonts.load(spec, chars);
            } catch (e) {
              failedSpecs.add(spec);
            }
          })
        );
        for (const item of message.items) {
          const spec =
            item.style + " " + item.weight + " 16px " + primaryFamily(item.css);
          if (failedSpecs.has(spec)) {
            results.push({
              key: item.key,
              failed: true,
            });
            continue;
          }
          const fontStr =
            item.style + " " + item.weight + " " + item.px + "px " + item.css;
          measureCtx.font = fontStr;
          measureCtx.textBaseline = "alphabetic";
          const box = computeGlyphBox(
            measureCtx.measureText(item.char),
            item.px,
            false
          );
          rasterCanvas.width = box.canvasW;
          rasterCanvas.height = box.canvasH;
          rasterCtx.font = fontStr;
          rasterCtx.textBaseline = "alphabetic";
          rasterCtx.fillStyle = "#ffffff";
          try {
            rasterCtx.textRendering = "optimizeLegibility";
          } catch (e) {}
          rasterCtx.fillText(item.char, box.baselineX, box.baselineY);
          const bitmap = rasterCanvas.transferToImageBitmap();
          results.push({
            key: item.key,
            bitmap,
            box,
            scale: item.scale,
          });
          transfer.push(bitmap);
        }
      } catch (e) {
        results.length = 0;
        transfer.length = 0;
        for (const item of message.items) {
          results.push({
            key: item.key,
            failed: true,
          });
        }
      }
      self.postMessage(
        {
          t: "rastered",
          id: message.id,
          results,
          elapsed: performance.now() - startedAt,
        },
        transfer
      );
    }

    self.onmessage = (event) => {
      const message = event.data;
      if (!message) return;
      if (message.t === "font") registerFont(message);
      else if (message.t === "fontCoverage") checkFontCoverage(message);
      else if (message.t === "raster") rasterBatch(message);
    };

    self.postMessage({
      t: "ready",
      supported:
        typeof self.fonts !== "undefined" && typeof FontFace === "function",
    });
  }

  const glyphWorkerBatchMin = 24;
  const glyphWorkerChunk = 96;
  const glyphWorkerChunkCost = 1500000;
  const glyphWorkerCostMin = 270000;
  const glyphWorkerMaxDeferrals = 3;
  const glyphWorkerAnimationGapMs = 250;
  const glyphWorkerTimeoutMs = 10000;
  const glyphWorkerFailedKeyLimit = 4000;

  const glyphWorker = {
    worker: null,
    url: null,
    readyTimer: null,
    enabled: true,
    ready: false,
    failed: false,
    failReason: null,
    nextBatchId: 1,
    batches: new Map(),
    pendingKeys: new Set(),
    failedKeys: new Set(),
    fontStates: new Map(),
    waiters: new Map(),
    prewarmed: false,
  };

  function glyphWorkerUsable() {
    return glyphWorker.enabled && glyphWorker.ready && !glyphWorker.failed;
  }

  function fontIdFromCss(css) {
    const match = /^"([^"]*)"/.exec(css);
    return match ? match[1] : null;
  }

  function glyphWorkerHasFont(css) {
    const id = fontIdFromCss(css);
    return id !== null && glyphWorker.fontStates.get(id) === "ready";
  }

  function normalizeFontFamilyName(value) {
    return Scratch.Cast.toString(value || "")
      .trim()
      .replace(/^["']|["']$/g, "")
      .toLowerCase();
  }

  function absoluteFontSource(src, baseHref) {
    return src.replace(
      /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/g,
      (whole, doubleQuoted, singleQuoted, bare) => {
        const raw =
          doubleQuoted !== undefined
            ? doubleQuoted
            : singleQuoted !== undefined
              ? singleQuoted
              : bare;
        try {
          return 'url("' + new URL(raw, baseHref).href + '")';
        } catch (e) {
          return whole;
        }
      }
    );
  }

  function collectFontFaceDescriptors(fontId) {
    const wanted = normalizeFontFamilyName(fontId);
    const faces = [];
    const visited = new Set();
    const visitRules = (rules, baseHref) => {
      for (let i = 0; i < rules.length; i++) {
        const rule = rules[i];
        if (
          typeof CSSFontFaceRule !== "undefined" &&
          rule instanceof CSSFontFaceRule
        ) {
          const style = rule.style;
          if (
            normalizeFontFamilyName(style.getPropertyValue("font-family")) !==
            wanted
          )
            continue;
          const faceSrc = style.getPropertyValue("src");
          if (!faceSrc) continue;
          faces.push({
            src: absoluteFontSource(faceSrc, baseHref),
            weight: style.getPropertyValue("font-weight") || "normal",
            style: style.getPropertyValue("font-style") || "normal",
            stretch: style.getPropertyValue("font-stretch") || "normal",
            unicodeRange:
              style.getPropertyValue("unicode-range") || "U+0-10FFFF",
          });
        } else if (
          typeof CSSImportRule !== "undefined" &&
          rule instanceof CSSImportRule
        ) {
          if (rule.styleSheet) visitSheet(rule.styleSheet);
        } else if (rule.cssRules) {
          visitRules(rule.cssRules, baseHref);
        }
      }
    };
    const visitSheet = (sheet) => {
      if (!sheet || visited.has(sheet)) return;
      visited.add(sheet);
      let rules = null;
      try {
        rules = sheet.cssRules;
      } catch (e) {
        return;
      }
      if (rules) visitRules(rules, sheet.href || document.baseURI);
    };
    for (const sheet of Array.from(document.styleSheets)) visitSheet(sheet);
    if (document.adoptedStyleSheets) {
      for (const sheet of Array.from(document.adoptedStyleSheets))
        visitSheet(sheet);
    }
    return faces;
  }

  const fontProbeStrings = [
    "Hxg",
    "\u03A9\u0416\u05E9\u0628\u0905\u0E01\u3042\u6F22\uD55C",
  ];
  const fontProbeBaselines = ["monospace", "sans-serif", "serif"];
  const fontProbeBaselineWidths = new Map();
  const textFontVerdicts = new Map();
  const textFontPending = new Set();
  let fontProbeContext = null;

  function faceFamilyName(face) {
    return face.family.replace(/^["']|["']$/g, "");
  }

  function quoteFontFamily(family) {
    return '"' + family.replace(/["\\]/g, "\\$&") + '"';
  }

  function fontDrawsProbe(family, probe) {
    if (!fontProbeContext)
      fontProbeContext = document.createElement("canvas").getContext("2d");
    const context = fontProbeContext;
    const quoted = quoteFontFamily(family);
    return fontProbeBaselines.some((baseline) => {
      const key = baseline + "\u0001" + probe;
      let baseWidth = fontProbeBaselineWidths.get(key);
      if (baseWidth === undefined) {
        context.font = "64px " + baseline;
        baseWidth = context.measureText(probe).width;
        fontProbeBaselineWidths.set(key, baseWidth);
      }
      context.font = "64px " + quoted + ", " + baseline;
      return context.measureText(probe).width !== baseWidth;
    });
  }

  function probeTextFontFamily(family, probe) {
    return document.fonts
      .load("64px " + quoteFontFamily(family), probe)
      .then((faces) => faces.length > 0 && fontDrawsProbe(family, probe));
  }

  function classifyTextFontFamily(family) {
    if (textFontPending.has(family)) return;
    textFontPending.add(family);
    probeTextFontFamily(family, fontProbeStrings[0])
      .then(
        (isText) => isText || probeTextFontFamily(family, fontProbeStrings[1])
      )
      .catch(() => true)
      .then((isText) => {
        textFontVerdicts.set(family, isText);
        textFontPending.delete(family);
      });
  }

  function isTextFontFamily(family) {
    const known = textFontVerdicts.get(family);
    if (known !== undefined) return known;
    if (fontDrawsProbe(family, fontProbeStrings[0])) {
      textFontVerdicts.set(family, true);
      return true;
    }
    classifyTextFontFamily(family);
    return false;
  }

  function classifyDocumentFonts() {
    if (!document.fonts) return;
    for (const face of Array.from(document.fonts)) {
      const family = faceFamilyName(face);
      if (!fontIds.includes(family)) isTextFontFamily(family);
    }
  }

  function documentHasFontFace(fontId) {
    const wanted = normalizeFontFamilyName(fontId);
    try {
      return Array.from(document.fonts).some(
        (face) => normalizeFontFamilyName(face.family) === wanted
      );
    } catch (e) {
      return true;
    }
  }

  const fontKerningStore = new Map();
  const fontKerningResolvedCache = new Map();
  const fontKerningPending = new Set();
  const fontKerningParsedFaceKeys = new Map();

  function normalizeUnicodeRangeKey(range) {
    return String(range || "U+0-10FFFF")
      .replace(/U\+0*([0-9A-Fa-f]+)/g, "u+$1")
      .replace(/\s+/g, "")
      .toLowerCase();
  }

  function faceDescriptorKey(face) {
    return (
      (face.weight || "normal") +
      "\u0001" +
      (face.style || "normal") +
      "\u0001" +
      normalizeUnicodeRangeKey(face.unicodeRange) +
      "\u0001" +
      (face.src || "")
    );
  }

  function hydrateKerningFace(rawFace) {
    const d = rawFace.data;
    let direct = null;
    if (d.directLeft && d.directLeft.length > 0) {
      direct = new Map();
      const left = d.directLeft;
      const right = d.directRight;
      const kern = d.directKern;
      for (let i = 0; i < left.length; i++) {
        const cp1 = left[i];
        let inner = direct.get(cp1);
        if (!inner) {
          inner = new Map();
          direct.set(cp1, inner);
        }
        inner.set(right[i], kern[i]);
      }
    }
    const classTables = [];
    if (d.classTables && d.classTables.length > 0) {
      for (let i = 0; i < d.classTables.length; i++) {
        const rawCt = d.classTables[i];
        const leftMap = new Map();
        for (let k = 0; k < rawCt.leftChars.length; k++) {
          leftMap.set(rawCt.leftChars[k], rawCt.leftClasses[k]);
        }
        const rightMap = new Map();
        for (let k = 0; k < rawCt.rightChars.length; k++) {
          rightMap.set(rawCt.rightChars[k], rawCt.rightClasses[k]);
        }
        let sparse = null;
        if (!rawCt.matrix && rawCt.spC1) {
          sparse = new Map();
          for (let k = 0; k < rawCt.spC1.length; k++) {
            const c1 = rawCt.spC1[k];
            let row = sparse.get(c1);
            if (!row) {
              row = new Map();
              sparse.set(c1, row);
            }
            row.set(rawCt.spC2[k], rawCt.spVal[k]);
          }
        }
        classTables.push({
          leftMap,
          rightMap,
          c2Count: rawCt.c2Count,
          hasCol0: !!rawCt.hasCol0,
          matrix: rawCt.matrix || null,
          sparse,
        });
      }
    }
    const asciiMask = new Uint8Array(32);
    const coveredCps = d.coveredCps || new Uint32Array(0);
    for (let i = 0; i < coveredCps.length; i++) {
      const cp = coveredCps[i];
      if (cp >= 256) break;
      asciiMask[cp >>> 3] |= 1 << (cp & 7);
    }
    return {
      weightMin: rawFace.weightMin,
      weightMax: rawFace.weightMax,
      style: rawFace.style,
      direct,
      classTables,
      asciiMask,
      coveredCps,
      hasPairs: !!d.hasPairs,
    };
  }

  function faceHasCodePoint(face, cp) {
    if (cp < 0) return false;
    if (cp < 256) {
      return (face.asciiMask[cp >>> 3] & (1 << (cp & 7))) !== 0;
    }
    const arr = face.coveredCps;
    let lo = 0;
    let hi = arr.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      const v = arr[mid];
      if (v === cp) return true;
      if (v < cp) lo = mid + 1;
      else hi = mid - 1;
    }
    return false;
  }

  function lookupSingleFaceKerningEm(face, cp1, cp2) {
    if (face.direct) {
      const inner = face.direct.get(cp1);
      if (inner) {
        const val = inner.get(cp2);
        if (val !== undefined) return val;
      }
    }
    const tables = face.classTables;
    for (let i = 0; i < tables.length; i++) {
      const ct = tables[i];
      const c1 = ct.leftMap.get(cp1);
      if (c1 === undefined) continue;
      let c2 = ct.rightMap.get(cp2);
      if (c2 === undefined) {
        if (ct.hasCol0 && faceHasCodePoint(face, cp2)) c2 = 0;
        else continue;
      }
      if (ct.matrix) {
        const val = ct.matrix[c1 * ct.c2Count + c2];
        if (val !== 0) return val;
      } else if (ct.sparse) {
        const row = ct.sparse.get(c1);
        if (row) {
          const val = row.get(c2);
          if (val) return val;
        }
      }
    }
    return 0;
  }

  function resolveFontKerningFaces(fontId, weightStr, styleStr) {
    const norm = normalizeFontFamilyName(fontId);
    const faces = fontKerningStore.get(norm);
    if (!faces) return null;
    if (!faces.length) return faces;
    const wantedWeight =
      weightStr === "bold"
        ? 700
        : weightStr === "normal"
          ? 400
          : Number(weightStr) || 400;
    const wantedStyle = normalizeCssFontStyle(styleStr);
    const cacheKey = norm + "\u0001" + wantedWeight + "\u0001" + wantedStyle;
    const cached = fontKerningResolvedCache.get(cacheKey);
    if (cached) return cached;
    let bestStyleScore = Infinity;
    let bestWeightDist = Infinity;
    let matched = [];
    for (let i = 0; i < faces.length; i++) {
      const f = faces[i];
      const sScore =
        f.style === wantedStyle
          ? 0
          : f.style === "oblique" && wantedStyle === "italic"
            ? 1
            : 2;
      const wDist =
        wantedWeight >= f.weightMin && wantedWeight <= f.weightMax
          ? 0
          : Math.min(
              Math.abs(wantedWeight - f.weightMin),
              Math.abs(wantedWeight - f.weightMax)
            );
      if (
        sScore < bestStyleScore ||
        (sScore === bestStyleScore && wDist < bestWeightDist)
      ) {
        bestStyleScore = sScore;
        bestWeightDist = wDist;
        matched = [f];
      } else if (sScore === bestStyleScore && wDist === bestWeightDist) {
        matched.push(f);
      }
    }
    fontKerningResolvedCache.set(cacheKey, matched);
    return matched;
  }

  function lookupFontKerningPair(faces, cp1, cp2) {
    for (let i = 0; i < faces.length; i++) {
      const f = faces[i];
      const eff1 = cp1 === 0x00A0 && !faceHasCodePoint(f, 0x00A0) ? 0x0020 : cp1;
      const eff2 = cp2 === 0x00A0 && !faceHasCodePoint(f, 0x00A0) ? 0x0020 : cp2;
      if (faceHasCodePoint(f, eff1) && faceHasCodePoint(f, eff2)) {
        return {
          covered: true,
          kernEm: f.hasPairs ? lookupSingleFaceKerningEm(f, eff1, eff2) : 0,
        };
      }
    }
    return null;
  }

  function hasParsedFontKerning(fontId) {
    return fontKerningStore.has(normalizeFontFamilyName(fontId));
  }

  function storeFontKerningResult(fontId, rawFaces, append) {
    const norm = normalizeFontFamilyName(fontId);
    const hydrated = rawFaces.map(hydrateKerningFace);
    if (append && fontKerningStore.has(norm)) {
      const existing = fontKerningStore.get(norm);
      for (let i = 0; i < hydrated.length; i++) existing.push(hydrated[i]);
    } else {
      fontKerningStore.set(norm, hydrated);
    }
    for (const key of Array.from(fontKerningResolvedCache.keys())) {
      if (key.startsWith(norm + "\u0001")) fontKerningResolvedCache.delete(key);
    }
    let anyPairs = false;
    for (let i = 0; i < hydrated.length; i++) {
      if (hydrated[i].hasPairs) {
        anyPairs = true;
        break;
      }
    }
    charAdvanceCache.clear();
    soloAdvanceCache.clear();
    if (anyPairs) requestRerenderVisibleTextTargets(fontId);
  }

  function filterLoadedFaceDescriptors(fontId, faces) {
    if (typeof document === "undefined" || !document.fonts) return faces;
    const norm = normalizeFontFamilyName(fontId);
    const loadedKeys = new Set();
    try {
      for (const df of document.fonts) {
        if (normalizeFontFamilyName(df.family) !== norm) continue;
        if (df.status === "loaded") {
          const [wMin, wMax] = parseCssWeightRange(df.weight);
          loadedKeys.add(
            wMin +
              "-" +
              wMax +
              "\u0001" +
              normalizeCssFontStyle(df.style) +
              "\u0001" +
              normalizeUnicodeRangeKey(df.unicodeRange)
          );
        }
      }
    } catch (e) {
      return faces;
    }
    if (!loadedKeys.size) return faces;
    const matched = faces.filter((face) => {
      const [wMin, wMax] = parseCssWeightRange(face.weight);
      const key =
        wMin +
        "-" +
        wMax +
        "\u0001" +
        normalizeCssFontStyle(face.style) +
        "\u0001" +
        normalizeUnicodeRangeKey(face.unicodeRange);
      return loadedKeys.has(key);
    });
    return matched.length ? matched : faces;
  }

  function scheduleMainThreadFontKerning(fontId, checkNewFaces) {
    const norm = normalizeFontFamilyName(fontId);
    if (!checkNewFaces && fontKerningStore.has(norm)) return;
    if (fontKerningPending.has(norm)) return;
    const allFaces = collectFontFaceDescriptors(fontId);
    if (!allFaces.length) return;
    const candidateFaces = filterLoadedFaceDescriptors(fontId, allFaces);
    let parsedKeys = fontKerningParsedFaceKeys.get(norm);
    if (!parsedKeys) {
      parsedKeys = new Set();
      fontKerningParsedFaceKeys.set(norm, parsedKeys);
    }
    const todo = [];
    for (let i = 0; i < candidateFaces.length; i++) {
      const f = candidateFaces[i];
      const fk = faceDescriptorKey(f);
      if (!parsedKeys.has(fk)) todo.push({ face: f, key: fk });
    }
    if (!todo.length) return;
    fontKerningPending.add(norm);
    runWhenIdle(async () => {
      try {
        if (!checkNewFaces && fontKerningStore.has(norm)) return;
        const parsed = [];
        for (let i = 0; i < todo.length; i++) {
          if (i > 0) await new Promise((r) => setTimeout(r, 0));
          if (!checkNewFaces && fontKerningStore.has(norm)) return;
          todo[i] && parsedKeys.add(todo[i].key);
          const res = await extractFaceKerningFromSource(todo[i].face, null, null);
          if (res) parsed.push(res);
        }
        if (!checkNewFaces && fontKerningStore.has(norm)) return;
        if (parsed.length || !checkNewFaces) {
          storeFontKerningResult(fontId, parsed, !!checkNewFaces);
        }
      } catch (e) {
      } finally {
        fontKerningPending.delete(norm);
      }
    }, 80);
  }

  function schedulePendingMainThreadKerning() {
    for (const fontId of loadedDocumentFonts) {
      if (!hasParsedFontKerning(fontId)) {
        scheduleMainThreadFontKerning(fontId, false);
      }
    }
  }

  function notifyWorkerFontCoverage(fontId, chars) {
    if (!glyphWorkerUsable() || !chars) return;
    if (!glyphWorker.fontStates.has(fontId)) {
      registerWorkerFont(fontId);
      return;
    }
    glyphWorker.worker.postMessage({
      t: "fontCoverage",
      id: fontId,
      chars,
    });
  }

  function registerWorkerFont(fontId) {
    if (!glyphWorkerUsable() || glyphWorker.fontStates.has(fontId)) return;
    const faces = collectFontFaceDescriptors(fontId);
    if (!faces.length && documentHasFontFace(fontId)) {
      glyphWorker.fontStates.set(fontId, "unavailable");
      return;
    }
    glyphWorker.fontStates.set(fontId, "pending");
    glyphWorker.worker.postMessage({
      t: "font",
      id: fontId,
      faces,
      skipKerning: hasParsedFontKerning(fontId),
    });
  }

  function releaseGlyphWorkerResources() {
    clearTimeout(glyphWorker.readyTimer);
    glyphWorker.readyTimer = null;
    for (const batch of glyphWorker.batches.values()) clearTimeout(batch.timer);
    glyphWorker.batches.clear();
    glyphWorker.pendingKeys.clear();
    if (glyphWorker.worker) {
      glyphWorker.worker.onmessage = null;
      glyphWorker.worker.onerror = null;
      glyphWorker.worker.onmessageerror = null;
      glyphWorker.worker.terminate();
      glyphWorker.worker = null;
    }
    if (glyphWorker.url) {
      URL.revokeObjectURL(glyphWorker.url);
      glyphWorker.url = null;
    }
  }

  function flushAllGlyphWaiters() {
    const targets = Array.from(glyphWorker.waiters.keys());
    glyphWorker.waiters.clear();
    for (const target of targets) scheduleRender(target);
  }

  function failGlyphWorker(reason) {
    glyphWorker.failed = true;
    glyphWorker.ready = false;
    glyphWorker.failReason = reason;
    glyphWorker.fontStates.clear();
    releaseGlyphWorkerResources();
    flushAllGlyphWaiters();
    schedulePendingMainThreadKerning();
  }

  function destroyGlyphWorker() {
    glyphWorker.enabled = false;
    glyphWorker.ready = false;
    glyphWorker.fontStates.clear();
    releaseGlyphWorkerResources();
    glyphWorker.waiters.clear();
  }

  function resolveGlyphWaiters(keys) {
    for (const [target, needed] of glyphWorker.waiters) {
      for (const key of keys) needed.delete(key);
      if (!needed.size) {
        glyphWorker.waiters.delete(target);
        scheduleRender(target);
      }
    }
  }

  function insertGlyphShape(key, shape) {
    makeRoomInGlyphCache();
    glyphCache.set(key, shape);
    glyphCacheBytes += shape.bytes;
  }

  const glyphUploadBudgetMs = 4;
  const glyphUploadQueue = [];
  let glyphUploadScheduled = false;

  function pumpGlyphUploads() {
    glyphUploadScheduled = false;
    const startTime = perfStart();
    const compositor = getGLCompositor();
    const deadline = performance.now() + glyphUploadBudgetMs;
    const doneKeys = [];
    while (glyphUploadQueue.length) {
      const entry = glyphUploadQueue.shift();
      if (compositor && glyphCache.get(entry.key) === entry.shape)
        compositor.getGlyphTexture(entry.shape);
      doneKeys.push(entry.key);
      if (performance.now() >= deadline) break;
    }
    perfEnd("glyph.upload", startTime);
    resolveGlyphWaiters(doneKeys);
    if (glyphUploadQueue.length) scheduleGlyphUploads();
  }

  function scheduleGlyphUploads() {
    if (glyphUploadScheduled) return;
    glyphUploadScheduled = true;
    requestAnimationFrame(pumpGlyphUploads);
  }

  function receiveWorkerGlyphs(message) {
    const batch = glyphWorker.batches.get(message.id);
    if (!batch) {
      for (const result of message.results) {
        if (result.bitmap) result.bitmap.close();
      }
      return;
    }
    clearTimeout(batch.timer);
    glyphWorker.batches.delete(message.id);
    perfEnd("glyph.worker.roundtrip", batch.startedAt);
    perfRecord("glyph.worker.raster", message.elapsed);
    const immediateKeys = [];
    let queued = false;
    for (const result of message.results) {
      glyphWorker.pendingKeys.delete(result.key);
      if (result.failed || !result.bitmap) {
        if (glyphWorker.failedKeys.size >= glyphWorkerFailedKeyLimit)
          glyphWorker.failedKeys.clear();
        glyphWorker.failedKeys.add(result.key);
        immediateKeys.push(result.key);
        continue;
      }
      if (glyphCache.has(result.key)) {
        result.bitmap.close();
        immediateKeys.push(result.key);
        continue;
      }
      const shape = buildGlyphShape(
        result.bitmap,
        result.box,
        false,
        result.scale
      );
      insertGlyphShape(result.key, shape);
      glyphUploadQueue.push({
        key: result.key,
        shape,
      });
      queued = true;
    }
    if (queued) scheduleGlyphUploads();
    if (immediateKeys.length) resolveGlyphWaiters(immediateKeys);
  }

  function onGlyphWorkerMessage(event) {
    const message = event.data;
    if (!message) return;
    if (message.t === "ready") {
      clearTimeout(glyphWorker.readyTimer);
      glyphWorker.readyTimer = null;
      if (!message.supported) {
        failGlyphWorker("no-font-api");
        return;
      }
      glyphWorker.ready = true;
      for (const fontId of loadedDocumentFonts) registerWorkerFont(fontId);
    } else if (message.t === "fontStatus") {
      glyphWorker.fontStates.set(
        message.id,
        message.ok ? "ready" : "unavailable"
      );
      if (message.ok && message.id === defaultBaseStyle().font)
        prewarmDefaultGlyphs();
    } else if (message.t === "fontKerning") {
      if (Array.isArray(message.faces)) {
        storeFontKerningResult(message.id, message.faces, !!message.append);
      }
    } else if (message.t === "rastered") {
      receiveWorkerGlyphs(message);
    }
  }

  function startGlyphWorker() {
    if (glyphWorker.worker || glyphWorker.failed) return;
    if (
      typeof Worker !== "function" ||
      typeof OffscreenCanvas !== "function" ||
      typeof Blob !== "function" ||
      typeof URL === "undefined" ||
      typeof URL.createObjectURL !== "function"
    ) {
      failGlyphWorker("unsupported");
      return;
    }
    try {
      const source =
        computeGlyphBox.toString() +
        "\n" +
        decodeBase64ToBytes.toString() +
        "\n" +
        classifyFontFormat.toString() +
        "\n" +
        parseFontSrcCandidates.toString() +
        "\n" +
        parseCssWeightRange.toString() +
        "\n" +
        normalizeCssFontStyle.toString() +
        "\n" +
        inflateRawBytes.toString() +
        "\n" +
        inflateZlibBytes.toString() +
        "\n" +
        decompressBrotliBytes.toString() +
        "\n" +
        decompressWoff2Stream.toString() +
        "\n" +
        extractSfntTablesFromBytes.toString() +
        "\n" +
        parseFontKerningTables.toString() +
        "\n" +
        extractFaceKerningFromSource.toString() +
        "\n(" +
        glyphWorkerMain.toString() +
        ")();";
      glyphWorker.url = URL.createObjectURL(
        new Blob([source], {
          type: "text/javascript",
        })
      );
      glyphWorker.worker = new Worker(glyphWorker.url);
    } catch (e) {
      failGlyphWorker("spawn");
      return;
    }
    glyphWorker.worker.onmessage = onGlyphWorkerMessage;
    glyphWorker.worker.onerror = () => failGlyphWorker("error");
    glyphWorker.worker.onmessageerror = () => failGlyphWorker("messageerror");
    glyphWorker.readyTimer = setTimeout(() => {
      if (!glyphWorker.ready) failGlyphWorker("timeout");
    }, glyphWorkerTimeoutMs);
  }

  function setGlyphWorkerEnabled(enabled) {
    glyphWorker.enabled = Scratch.Cast.toBoolean(enabled);
    if (glyphWorker.enabled && glyphWorker.ready) {
      for (const fontId of loadedDocumentFonts) registerWorkerFont(fontId);
    } else if (!glyphWorker.enabled) {
      schedulePendingMainThreadKerning();
    }
  }

  function glyphWorkerStatus() {
    const fonts = {};
    for (const [id, state] of glyphWorker.fontStates) fonts[id] = state;
    return {
      hasWorker: !!glyphWorker.worker,
      enabled: glyphWorker.enabled,
      ready: glyphWorker.ready,
      failed: glyphWorker.failed,
      failReason: glyphWorker.failReason,
      fonts,
      pendingGlyphs: glyphWorker.pendingKeys.size,
      cachedGlyphs: glyphCache.size,
    };
  }

  function glyphRasterCost(size, scale = destScale) {
    const px = Math.max(1, Math.round(size * scale));
    return px * px * 1.3;
  }

  function chunkGlyphRequests(requests) {
    const chunks = [];
    let chunk = [];
    let cost = 0;
    for (const request of requests) {
      chunk.push(request);
      cost += glyphRasterCost(request.size, request.scale);
      if (chunk.length >= glyphWorkerChunk || cost >= glyphWorkerChunkCost) {
        chunks.push(chunk);
        chunk = [];
        cost = 0;
      }
    }
    if (chunk.length) chunks.push(chunk);
    return chunks;
  }

  function dispatchGlyphRequests(requests) {
    if (!requests.length || !glyphWorkerUsable()) return;
    for (const chunk of chunkGlyphRequests(requests)) {
      const id = glyphWorker.nextBatchId++;
      const items = chunk.map((request) => {
        glyphWorker.pendingKeys.add(request.key);
        return {
          key: request.key,
          char: request.char,
          css: request.css,
          px: Math.max(1, Math.round(request.size * request.scale)),
          scale: request.scale,
          weight: request.weight,
          style: request.style,
        };
      });
      glyphWorker.batches.set(id, {
        keys: items.map((item) => item.key),
        startedAt: perfStart(),
        timer: setTimeout(
          () => failGlyphWorker("timeout"),
          glyphWorkerTimeoutMs
        ),
      });
      glyphWorker.worker.postMessage({
        t: "raster",
        id,
        items,
      });
    }
  }

  function prewarmDefaultGlyphs() {
    if (glyphWorker.prewarmed) return;
    glyphWorker.prewarmed = true;
    const base = defaultBaseStyle();
    const css = cssFontFamily(base.font);
    const requests = [];
    for (let code = 33; code <= 126; code++) {
      const char = String.fromCharCode(code);
      const scale = resolutionScaleForMode(globalTextResolution);
      const key = glyphCacheKey(
        char,
        css,
        base.size,
        "normal",
        "normal",
        scale
      );
      if (glyphCache.has(key) || glyphWorker.pendingKeys.has(key)) continue;
      requests.push({
        key,
        char,
        css,
        size: base.size,
        scale,
        weight: "normal",
        style: "normal",
      });
    }
    dispatchGlyphRequests(requests);
  }

  function deferForWorkerGlyphs(target, state, paintOps, cull) {
    if (!glyphWorkerUsable()) return false;
    if (
      state.hasPaintedOnce &&
      state.lastPaintAt &&
      performance.now() - state.lastPaintAt < glyphWorkerAnimationGapMs
    )
      return false;
    if ((state.workerDeferrals || 0) >= glyphWorkerMaxDeferrals) return false;
    let requests = null;
    let needed = null;
    let cost = 0;
    for (let i = 0; i < paintOps.length; i++) {
      const op = paintOps[i];
      const char = op.text;
      if (char === "\u00A0" || char === "") continue;
      if (cull && (cull.empty || !opMayBeVisible(op, cull))) continue;
      const font = op.font;
      const key = glyphCacheKey(
        char,
        font["font-family"],
        font["font-size"],
        font["font-weight"],
        font["font-style"],
        destScale
      );
      if (glyphCache.has(key)) continue;
      if (glyphWorker.pendingKeys.has(key)) {
        if (!needed) needed = new Set();
        needed.add(key);
        continue;
      }
      if (
        glyphWorker.failedKeys.has(key) ||
        isEmojiChar(char) ||
        !glyphWorkerHasFont(font["font-family"])
      )
        continue;
      if (!requests) requests = new Map();
      if (!requests.has(key)) {
        cost += glyphRasterCost(font["font-size"], destScale);
        requests.set(key, {
          key,
          char,
          css: font["font-family"],
          size: font["font-size"],
          scale: destScale,
          weight: font["font-weight"],
          style: font["font-style"],
        });
      }
    }
    if (!requests && !needed) return false;
    if (
      !needed &&
      requests.size < glyphWorkerBatchMin &&
      cost < glyphWorkerCostMin
    )
      return false;
    state.workerDeferrals = (state.workerDeferrals || 0) + 1;
    if (requests) {
      if (!needed) needed = new Set();
      for (const key of requests.keys()) needed.add(key);
      dispatchGlyphRequests(Array.from(requests.values()));
    }
    glyphWorker.waiters.set(target, needed);
    return true;
  }

  const maskGlyphStencilCache = new Map();
  const stencilCacheLimit = 400;
  const maskScratchCanvasPool = [];
  const canvasSizeBucket = 32;

  function bucketSize(n) {
    return Math.max(
      canvasSizeBucket,
      Math.ceil(n / canvasSizeBucket) * canvasSizeBucket
    );
  }

  const sharedPatternSurface = (() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    return {
      canvas,
      ctx: canvas.getContext("2d"),
      cacheKey: null,
      pattern: null,
      capW: canvas.width,
      capH: canvas.height,
    };
  })();

  function sampleMaskPattern(texture, matrix, w, h) {
    const surface = sharedPatternSurface;
    let patternDirty = surface.cacheKey !== texture.cacheKey;
    if (surface.capW < w || surface.capH < h) {
      surface.capW = Math.max(surface.capW, bucketSize(w));
      surface.capH = Math.max(surface.capH, bucketSize(h));
      surface.canvas.width = surface.capW;
      surface.canvas.height = surface.capH;
      patternDirty = true;
    }
    if (patternDirty) {
      surface.pattern = surface.ctx.createPattern(texture.canvas, "repeat");
      surface.cacheKey = texture.cacheKey;
    }
    if (!surface.pattern) return null;

    surface.pattern.setTransform(matrix);
    surface.ctx.setTransform(1, 0, 0, 1, 0, 0);
    surface.ctx.globalAlpha = 1;
    surface.ctx.globalCompositeOperation = "source-over";
    surface.ctx.clearRect(0, 0, w, h);
    surface.ctx.fillStyle = surface.pattern;
    surface.ctx.fillRect(0, 0, w, h);

    return surface.canvas;
  }

  function getMaskGlyphStencil(shape) {
    let stencil = maskGlyphStencilCache.get(shape);
    if (stencil) return stencil;
    stencil = acquirePooledCanvas(
      stencilCanvasPool,
      shape.canvas.width,
      shape.canvas.height
    );
    const sctx = stencil.getContext("2d");
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.globalCompositeOperation = "source-over";
    sctx.clearRect(0, 0, stencil.width, stencil.height);
    sctx.fillStyle = "#ffffff";
    sctx.fillRect(0, 0, stencil.width, stencil.height);
    sctx.globalCompositeOperation = "destination-in";
    sctx.drawImage(shape.canvas, 0, 0);
    if (maskGlyphStencilCache.size >= stencilCacheLimit) {
      const evictedShape = maskGlyphStencilCache.keys().next().value;
      releasePooledCanvas(
        stencilCanvasPool,
        maskGlyphStencilCache.get(evictedShape)
      );
      maskGlyphStencilCache.delete(evictedShape);
    }
    maskGlyphStencilCache.set(shape, stencil);
    return stencil;
  }

  function acquireMaskScratchCanvas(w, h) {
    let best = -1;
    let bestArea = Infinity;
    for (let i = 0; i < maskScratchCanvasPool.length; i++) {
      const c = maskScratchCanvasPool[i];
      if (c.width >= w && c.height >= h) {
        const area = c.width * c.height;
        if (area < bestArea) {
          bestArea = area;
          best = i;
        }
      }
    }
    let canvas;
    if (best !== -1) {
      canvas = maskScratchCanvasPool.splice(best, 1)[0];
    } else {
      canvas = maskScratchCanvasPool.length
        ? maskScratchCanvasPool.pop()
        : document.createElement("canvas");
      const cw = Math.max(canvas.width, bucketSize(w));
      const ch = Math.max(canvas.height, bucketSize(h));
      if (canvas.width !== cw) canvas.width = cw;
      if (canvas.height !== ch) canvas.height = ch;
    }
    canvas.usedW = w;
    canvas.usedH = h;
    return canvas;
  }

  function releaseMaskScratchCanvas(canvas) {
    if (maskScratchCanvasPool.length < 64) maskScratchCanvasPool.push(canvas);
  }

  function drawMaskedGlyph(
    destCtx,
    char,
    fontFamily,
    size,
    weight,
    style,
    mask,
    texture,
    worldDrawX,
    worldDrawY,
    spanW,
    spanH,
    spanOriginX,
    spanOriginY,
    destX,
    destY,
    alpha
  ) {
    const coverage = clampPercentToUnit(Scratch.Cast.toNumber(mask.coverage));
    if (coverage <= 0) return;

    const shape = getGlyphShape(char, fontFamily, size, weight, style);
    const w = shape.canvas.width;
    const h = shape.canvas.height;

    const zoom = Math.max(
      0.01,
      (Scratch.Cast.toNumber(mask.zoom) || 100) / 100
    );
    const rotation = Scratch.Cast.toNumber(mask.rotation);
    const anchorX = (mask.x || 0) * destScale - destX;
    const anchorY = -(mask.y || 0) * destScale - destY;

    const matrix = new DOMMatrix();
    matrix.translateSelf(anchorX, anchorY);
    if (rotation !== 0) matrix.rotateSelf(rotation);
    matrix.scaleSelf(zoom, zoom);

    const sampled = sampleMaskPattern(texture, matrix, w, h);
    if (!sampled) return;

    const scratch = acquireMaskScratchCanvas(w, h);
    const sctx = scratch.getContext("2d");
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, w, h);
    sctx.globalAlpha = 1;
    sctx.globalCompositeOperation = "source-over";
    sctx.drawImage(sampled, 0, 0, w, h, 0, 0, w, h);

    const stencil = getMaskGlyphStencil(shape);
    sctx.globalCompositeOperation = "destination-in";
    sctx.drawImage(stencil, 0, 0);
    sctx.globalCompositeOperation = "source-over";

    if (coverage < 1) {
      const seamless = mask.seamless !== false;
      const localOffsetX = seamless ? worldDrawX - spanOriginX : 0;
      const localOffsetY = seamless ? worldDrawY - spanOriginY : 0;
      const effSpanW = seamless && spanW ? spanW : w;
      const effSpanH = seamless && spanH ? spanH : h;
      const blurPx = Math.max(0, Scratch.Cast.toNumber(mask.blur)) * destScale;
      const direction = mask.direction || wipeDirectionBottomUp;
      const bandHalf = Math.max(0.5, blurPx / 2);

      let revealEdge, axisIsX, growsPositive;
      if (direction === wipeDirectionLeftRight) {
        revealEdge = effSpanW * coverage - localOffsetX;
        axisIsX = true;
        growsPositive = true;
      } else if (direction === wipeDirectionRightLeft) {
        revealEdge = effSpanW - effSpanW * coverage - localOffsetX;
        axisIsX = true;
        growsPositive = false;
      } else if (direction === wipeDirectionUpDown) {
        revealEdge = effSpanH * coverage - localOffsetY;
        axisIsX = false;
        growsPositive = true;
      } else {
        revealEdge = effSpanH - effSpanH * coverage - localOffsetY;
        axisIsX = false;
        growsPositive = false;
      }

      const axisSize = axisIsX ? w : h;
      const gradStart = growsPositive
        ? revealEdge - bandHalf
        : revealEdge + bandHalf;
      const gradEnd = growsPositive
        ? revealEdge + bandHalf
        : revealEdge - bandHalf;
      const bandFrom = Math.min(gradStart, gradEnd);
      const bandTo = Math.max(gradStart, gradEnd);

      if (bandTo <= 0) {
        if (growsPositive) {
          releaseMaskScratchCanvas(scratch);
          return;
        }
      } else if (bandFrom >= axisSize) {
        if (!growsPositive) {
          releaseMaskScratchCanvas(scratch);
          return;
        }
      } else {
        sctx.globalCompositeOperation = "destination-in";
        const gradient = axisIsX
          ? sctx.createLinearGradient(gradStart, 0, gradEnd, 0)
          : sctx.createLinearGradient(0, gradStart, 0, gradEnd);
        gradient.addColorStop(0, "rgba(255,255,255,1)");
        gradient.addColorStop(1, "rgba(255,255,255,0)");
        sctx.fillStyle = gradient;
        sctx.fillRect(0, 0, w, h);
        sctx.globalCompositeOperation = "source-over";
      }
    }

    destCtx.save();
    destCtx.globalAlpha = alpha;
    destCtx.drawImage(scratch, 0, 0, w, h, destX, destY, w, h);
    destCtx.restore();

    releaseMaskScratchCanvas(scratch);
  }

  function tintGlyph(shape, color, emojiMode) {
    if (shape.isColorGlyph && emojiMode === 2) return shape.canvas;
    let tintedCanvas = shape.tinted.get(color);
    if (tintedCanvas) return tintedCanvas;

    tintedCanvas = acquirePooledCanvas(
      tintedCanvasPool,
      shape.canvas.width,
      shape.canvas.height
    );
    const tctx = tintedCanvas.getContext("2d");
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.globalCompositeOperation = "source-over";
    tctx.clearRect(0, 0, tintedCanvas.width, tintedCanvas.height);
    tctx.fillStyle = color;
    tctx.fillRect(0, 0, tintedCanvas.width, tintedCanvas.height);
    tctx.globalCompositeOperation = "destination-in";
    tctx.drawImage(shape.canvas, 0, 0);

    if (shape.tinted.size >= tintCacheLimit) {
      const evictedColor = shape.tinted.keys().next().value;
      releasePooledCanvas(tintedCanvasPool, shape.tinted.get(evictedColor));
      shape.tinted.delete(evictedColor);
      if (shape.bitmaps) shape.bitmaps.delete(evictedColor);
    }
    shape.tinted.set(color, tintedCanvas);
    return tintedCanvas;
  }

  const blurQuantumPx = 0.5;
  const blurMaxPx = 80;

  function quantizeBlurPx(blurPx) {
    const clamped = Math.min(blurMaxPx, blurPx);
    return Math.round(clamped / blurQuantumPx) * blurQuantumPx;
  }

  function buildGradientCanvasStyle(
    ctx,
    gradient,
    spanW,
    spanH,
    localOffsetXPx,
    localOffsetYPx
  ) {
    const colors = gradient.colors;
    const last = colors.length - 1;
    const cx = spanW / 2 - localOffsetXPx;
    const cy = spanH / 2 - localOffsetYPx;
    const type = gradient.type || gradientTypeLinear;

    if (type === gradientTypeRadial) {
      const radius = Math.max(1, Math.sqrt(spanW * spanW + spanH * spanH) / 2);
      const canvasGradient = ctx.createRadialGradient(
        cx,
        cy,
        0,
        cx,
        cy,
        radius
      );
      for (let c = 0; c <= last; c++) {
        canvasGradient.addColorStop(last === 0 ? 0 : c / last, colors[c]);
      }
      return canvasGradient;
    }

    if (type === gradientTypeConic) {
      const startAngleRad =
        ((gradient.angle || 0) * Math.PI) / 180 - Math.PI / 2;
      const canvasGradient = ctx.createConicGradient(startAngleRad, cx, cy);
      for (let c = 0; c <= last; c++) {
        canvasGradient.addColorStop(last === 0 ? 0 : c / last, colors[c]);
      }
      return canvasGradient;
    }

    const angleRad = ((gradient.angle || 0) * Math.PI) / 180;
    const dx = Math.cos(angleRad);
    const dy = Math.sin(angleRad);
    const halfW = spanW / 2;
    const halfH = spanH / 2;
    const half = Math.abs(dx) * halfW + Math.abs(dy) * halfH;
    const x0 = cx - dx * half;
    const y0 = cy - dy * half;
    const x1 = cx + dx * half;
    const y1 = cy + dy * half;
    const canvasGradient = ctx.createLinearGradient(x0, y0, x1, y1);
    for (let c = 0; c <= last; c++) {
      canvasGradient.addColorStop(last === 0 ? 0 : c / last, colors[c]);
    }
    return canvasGradient;
  }

  function tintGlyphGradient(
    shape,
    gradient,
    spanW,
    spanH,
    localOffsetXPx,
    localOffsetYPx
  ) {
    const scratchCanvas = acquirePooledCanvas(
      tintedCanvasPool,
      shape.canvas.width,
      shape.canvas.height
    );
    const tctx = scratchCanvas.getContext("2d");
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.globalCompositeOperation = "source-over";
    tctx.clearRect(0, 0, scratchCanvas.width, scratchCanvas.height);
    tctx.fillStyle = buildGradientCanvasStyle(
      tctx,
      gradient,
      spanW,
      spanH,
      localOffsetXPx,
      localOffsetYPx
    );
    tctx.fillRect(0, 0, scratchCanvas.width, scratchCanvas.height);
    tctx.globalCompositeOperation = "destination-in";
    tctx.drawImage(shape.canvas, 0, 0);
    return scratchCanvas;
  }

  const borderOffsetsCache = new Map();

  function getBorderOffsets(borderSize) {
    const key = Math.round(borderSize * 4);
    let offsets = borderOffsetsCache.get(key);
    if (offsets) return offsets;

    const steps = Math.max(8, Math.ceil((Math.PI * 2 * borderSize) / 1.5));
    offsets = [];
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      offsets.push([
        Math.cos(angle) * borderSize,
        Math.sin(angle) * borderSize,
      ]);
    }

    if (borderOffsetsCache.size >= 64) {
      const evictedKey = borderOffsetsCache.keys().next().value;
      borderOffsetsCache.delete(evictedKey);
    }
    borderOffsetsCache.set(key, offsets);
    return offsets;
  }

  function getGlyphBitmap(char, fontFamily, size, weight, style, color) {
    const shape = getGlyphShape(char, fontFamily, size, weight, style);
    let bitmap = shape.bitmaps && shape.bitmaps.get(color);
    if (bitmap) return bitmap;
    const canvas = tintGlyph(shape, color);
    bitmap = {
      canvas,
      advance: shape.advance,
      baselineOriginXEm: shape.baselineOriginXEm,
      baselineOriginYEm: shape.baselineOriginYEm,
      fontAscentEm: shape.fontAscentEm,
      fontDescentEm: shape.fontDescentEm,
      shape,
    };
    if (!shape.bitmaps) shape.bitmaps = new Map();
    if (shape.bitmaps.size >= tintCacheLimit) {
      shape.bitmaps.delete(shape.bitmaps.keys().next().value);
    }
    shape.bitmaps.set(color, bitmap);
    return bitmap;
  }

  const readbackCanvas = document.createElement("canvas");
  const readbackCtx = readbackCanvas.getContext("2d", {
    willReadFrequently: true,
  });

  function getGlyphInkBand(glyph, rowStart, rowEnd) {
    const w = glyph.canvas.width;
    const rows = rowEnd - rowStart + 1;
    if (rows <= 0 || w <= 0) return new Uint8Array(Math.max(0, w));
    const cacheKey = rowStart + ":" + rowEnd;
    let bands = glyph.inkBands;
    if (!bands) {
      bands = new Map();
      glyph.inkBands = bands;
    }
    let ink = bands.get(cacheKey);
    if (ink) return ink;
    if (readbackCanvas.width !== w) readbackCanvas.width = w;
    if (readbackCanvas.height !== rows) readbackCanvas.height = rows;
    readbackCtx.setTransform(1, 0, 0, 1, 0, 0);
    readbackCtx.clearRect(0, 0, w, rows);
    readbackCtx.drawImage(glyph.canvas, 0, rowStart, w, rows, 0, 0, w, rows);
    const data = readbackCtx.getImageData(0, 0, w, rows).data;
    ink = new Uint8Array(w);
    for (let y = 0; y < rows; y++) {
      const rowOffset = y * w * 4;
      for (let x = 0; x < w; x++) {
        if (data[rowOffset + x * 4 + 3] > 16) ink[x] = 1;
      }
    }
    if (bands.size >= 8) bands.delete(bands.keys().next().value);
    bands.set(cacheKey, ink);
    return ink;
  }

  function invalidateGlyphCacheForFamily(fontFamily) {
    for (const key of Array.from(glyphCache.keys())) {
      if (key.indexOf("\u0001" + fontFamily + "\u0001") !== -1)
        removeGlyphShape(key);
    }
    for (const key of glyphWorker.failedKeys) {
      if (key.indexOf("\u0001" + fontFamily + "\u0001") !== -1)
        glyphWorker.failedKeys.delete(key);
    }
  }

  const maskTextureRasterSize = 512;
  const maskTextureCache = new Map();
  const maskTexturePending = new Map();

  function maskCostumeKey(targetName, costume) {
    return (
      targetName +
      "\u0001" +
      costume.name +
      "\u0001" +
      (costume.assetId || costume.skinId || "")
    );
  }

  function findCostumeByRef(targetName, costumeName) {
    for (const target of runtime.targets) {
      if (target.isOriginal === false) continue;
      const name = target.isStage ? "Stage" : target.getName();
      if (name !== targetName) continue;
      const index = target.getCostumeIndexByName(costumeName);
      if (index !== -1) return target.getCostumes()[index];
    }
    return null;
  }

  function rasterizeCostumeFromSkin(costume, targetName, smoothing = true) {
    if (typeof costume.skinId !== "number") return null;
    const skin = renderer._allSkins && renderer._allSkins[costume.skinId];
    if (!skin) return null;

    let source = null;
    if (skin._silhouette && skin._silhouette._lazyData) {
      source = skin._silhouette._lazyData;
    } else if (skin._svgImage && skin._svgImageLoaded) {
      source = skin._svgImage;
    } else if (skin._image) {
      source = skin._image;
    } else if (skin.canvas) {
      source = skin.canvas;
    } else if (skin._canvas) {
      source = skin._canvas;
    } else if (skin._svgRenderer && skin._svgRenderer._cachedImage) {
      source = skin._svgRenderer._cachedImage;
    } else if (skin._svgRenderer && skin._svgRenderer.canvas) {
      source = skin._svgRenderer.canvas;
    }
    if (!source) return null;

    const silhouetteW = skin._silhouette && skin._silhouette._width;
    const silhouetteH = skin._silhouette && skin._silhouette._height;
    const nativeW =
      source.naturalWidth ||
      source.width ||
      silhouetteW ||
      (skin.size && skin.size[0]) ||
      1;
    const nativeH =
      source.naturalHeight ||
      source.height ||
      silhouetteH ||
      (skin.size && skin.size[1]) ||
      1;
    if (!nativeW || !nativeH) return null;
    const aspect = nativeW / nativeH;
    let canvasW, canvasH;
    if (aspect >= 1) {
      canvasW = maskTextureRasterSize;
      canvasH = Math.max(1, Math.round(maskTextureRasterSize / aspect));
    } else {
      canvasH = maskTextureRasterSize;
      canvasW = Math.max(1, Math.round(maskTextureRasterSize * aspect));
    }
    const canvas = document.createElement("canvas");
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = smoothing;
    try {
      ctx.drawImage(source, 0, 0, canvasW, canvasH);
    } catch (e) {
      return null;
    }
    return { canvas, width: canvasW, height: canvasH };
  }

  function padSvgViewBox(svgText) {
    return svgText.replace(/<svg\b[^>]*>/i, (svgTag) => {
      const viewBoxMatch = svgTag.match(/(\sviewBox\s*=\s*)(["'])(.*?)\2/i);
      if (!viewBoxMatch) return svgTag;
      const viewBox = viewBoxMatch[3]
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      if (
        viewBox.length !== 4 ||
        !viewBox.every(Number.isFinite) ||
        viewBox[2] <= 0 ||
        viewBox[3] <= 0
      )
        return svgTag;
      const padding = Math.max(viewBox[2], viewBox[3]) * 0.02;
      const paddedViewBox = [
        viewBox[0] - padding,
        viewBox[1] - padding,
        viewBox[2] + padding * 2,
        viewBox[3] + padding * 2,
      ].join(" ");
      return svgTag.replace(
        viewBoxMatch[0],
        `${viewBoxMatch[1]}${viewBoxMatch[2]}${paddedViewBox}${viewBoxMatch[2]}`
      );
    });
  }

  function rasterizeCostumeToCanvas(costume, targetName, smoothing = true) {
    return new Promise((resolve) => {
      const asset = costume.asset;
      if (!asset) {
        const fromSkin = rasterizeCostumeFromSkin(
          costume,
          targetName,
          smoothing
        );
        resolve(fromSkin);
        return;
      }
      let url;
      let revoke = false;
      try {
        if (costume.dataFormat === "svg") {
          const svgText = padSvgViewBox(asset.decodeText());
          url =
            "data:image/svg+xml;charset=utf8," + encodeURIComponent(svgText);
        } else {
          url = asset.encodeDataURI();
        }
      } catch (e) {
        const fromSkin = rasterizeCostumeFromSkin(
          costume,
          targetName,
          smoothing
        );
        resolve(fromSkin);
        return;
      }

      const img = new Image();
      img.onload = () => {
        const nativeW = img.naturalWidth || img.width || 1;
        const nativeH = img.naturalHeight || img.height || 1;
        const aspect = nativeW / nativeH;
        let canvasW, canvasH;
        if (aspect >= 1) {
          canvasW = maskTextureRasterSize;
          canvasH = Math.max(1, Math.round(maskTextureRasterSize / aspect));
        } else {
          canvasH = maskTextureRasterSize;
          canvasW = Math.max(1, Math.round(maskTextureRasterSize * aspect));
        }
        const canvas = document.createElement("canvas");
        canvas.width = canvasW;
        canvas.height = canvasH;
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = smoothing;
        ctx.drawImage(img, 0, 0, canvasW, canvasH);
        if (revoke) URL.revokeObjectURL(url);
        resolve({
          canvas,
          width: canvasW,
          height: canvasH,
        });
      };
      img.onerror = () => {
        if (revoke) URL.revokeObjectURL(url);
        const fromSkin = rasterizeCostumeFromSkin(
          costume,
          targetName,
          smoothing
        );
        resolve(fromSkin);
      };
      img.src = url;
    });
  }

  function getMaskPlacement(costume, targetName) {
    if (targetName !== "Stage") return null;
    if (!renderer || !renderer._allSkins || typeof costume.skinId !== "number")
      return null;
    const skin = renderer._allSkins[costume.skinId];
    if (!skin) return null;
    const size = skin.size;
    const center = skin.rotationCenter;
    if (!size || !center) return null;
    const width = Scratch.Cast.toNumber(size[0]);
    const height = Scratch.Cast.toNumber(size[1]);
    const centerX = Scratch.Cast.toNumber(center[0]);
    const centerY = Scratch.Cast.toNumber(center[1]);
    if (
      !(width > 0) ||
      !(height > 0) ||
      !Number.isFinite(centerX) ||
      !Number.isFinite(centerY)
    )
      return null;
    return { width, height, centerX, centerY };
  }

  function getMaskTexture(targetName, costumeName) {
    const costume = findCostumeByRef(targetName, costumeName);
    if (!costume) return null;
    const key = maskCostumeKey(targetName, costume);
    const cached = maskTextureCache.get(key);
    if (cached) {
      cached.placement = getMaskPlacement(costume, targetName);
      return cached;
    }

    if (!maskTexturePending.has(key)) {
      const promise = rasterizeCostumeToCanvas(costume, targetName).then(
        (result) => {
          maskTexturePending.delete(key);
          if (result) {
            result.cacheKey = key;
            maskTextureCache.set(key, result);
            repaintAllTargetsUsingMasks();
          }
          return result;
        }
      );
      maskTexturePending.set(key, promise);
    }
    return null;
  }

  function repaintAllTargetsUsingMasks() {
    for (const candidate of runtime.targets) {
      const state = candidate.getCustomState(stateKey);
      if (!state || !state.visible) continue;
      if (!state.charMasks || !Object.keys(state.charMasks).length) continue;
      state.paintFingerprint = null;
      schedulePaint(candidate, state);
    }
  }

  function shapingFontStyleKey(style) {
    return (
      style.font +
      "\u0001" +
      style.size +
      "\u0001" +
      (style.bold ? 1 : 0) +
      "\u0001" +
      (style.italic ? 1 : 0)
    );
  }

  const shapingFontStyleCache = new Map();
  const shapingFontStyleCacheLimit = 500;

  function shapingFontStyle(style) {
    const key = shapingFontStyleKey(style);
    let cached = shapingFontStyleCache.get(key);
    if (cached) return cached;
    const fontFamily = cssFontFamily(style.font);
    const fontWeight = style.bold ? "bold" : "normal";
    const fontStyle = style.italic ? "italic" : "normal";
    const styleHash =
      ((hashString(fontFamily) * 33) ^
        (hashString(fontWeight) * 33) ^
        hashString(fontStyle)) |
      0;
    cached = {
      "font-family": fontFamily,
      "font-size": style.size,
      "font-weight": fontWeight,
      "font-style": fontStyle,
      styleHash: styleHash,
    };
    if (shapingFontStyleCache.size >= shapingFontStyleCacheLimit) {
      shapingFontStyleCache.delete(shapingFontStyleCache.keys().next().value);
    }
    shapingFontStyleCache.set(key, cached);
    return cached;
  }

  function canvasFontString(fontStyle) {
    return `${fontStyle["font-style"]} ${fontStyle["font-weight"]} ${fontStyle["font-size"]}px ${fontStyle["font-family"]}`;
  }

  const imageFontMetricsCache = new Map();

  function imageFontMetrics(fontStyle, scale = 1) {
    const key =
      fontStyle.styleHash +
      "\u0001" +
      fontStyle["font-size"] +
      "\u0001" +
      scale;
    const cached = imageFontMetricsCache.get(key);
    if (cached) return cached;
    glyphMeasureCtx.font = `${fontStyle["font-style"]} ${fontStyle["font-weight"]} ${fontStyle["font-size"] * scale}px ${fontStyle["font-family"]}`;
    applyCanvasLanguage(glyphMeasureCtx, fontStyle["font-family"]);
    glyphMeasureCtx.textBaseline = "alphabetic";
    const metrics = glyphMeasureCtx.measureText("M");
    const ascent =
      metrics.fontBoundingBoxAscent ||
      metrics.actualBoundingBoxAscent ||
      fontStyle["font-size"] * scale * 0.8;
    const descent =
      metrics.fontBoundingBoxDescent ||
      metrics.actualBoundingBoxDescent ||
      fontStyle["font-size"] * scale * 0.2;
    const inkAscent = metrics.actualBoundingBoxAscent || ascent;
    const inkDescent = metrics.actualBoundingBoxDescent || 0;
    const result = {
      ascent: ascent / scale,
      descent: descent / scale,
      height: (ascent + descent) / scale,
      inkCenterOffset: (inkAscent - inkDescent) / (2 * scale),
    };
    if (imageFontMetricsCache.size >= 500)
      imageFontMetricsCache.delete(imageFontMetricsCache.keys().next().value);
    imageFontMetricsCache.set(key, result);
    return result;
  }

  function sameShapingStyle(a, b) {
    return (
      a.font === b.font &&
      a.size === b.size &&
      a.bold === b.bold &&
      a.italic === b.italic &&
      a.color === b.color &&
      a.underline === b.underline &&
      a.strike === b.strike
    );
  }

  const _hasOwn = Object.prototype.hasOwnProperty;

  function splitShapingRuns(line, startGlobalIndex) {
    const runs = [];
    let current = null;
    let globalIndex = startGlobalIndex;

    for (const rc of line) {
      if (!current || !sameShapingStyle(current.style, rc)) {
        current = {
          chars: [],
          style: rc,
          startIndex: globalIndex,
        };
        runs.push(current);
      }
      current.chars.push(rc);
      globalIndex += 1;
    }
    return runs;
  }

  const charAdvanceCache = new Map();
  const charAdvanceCacheLimit = 4000;
  const soloAdvanceCache = new Map();
  const soloAdvanceCacheLimit = 4000;

  function charAdvanceCacheKey(fontStyle, letterSpacing, prevChar, char) {
    return (
      fontStyle.styleHash +
      "\u0001" +
      fontStyle["font-size"] +
      "\u0001" +
      (letterSpacing || 0) +
      "\u0001" +
      (prevChar === undefined ? "" : prevChar) +
      "\u0001" +
      char
    );
  }

  function soloAdvanceCacheKey(fontStyle, char) {
    return (
      fontStyle.styleHash +
      "\u0001" +
      fontStyle["font-size"] +
      "\u0001" +
      char
    );
  }

  function singleSimpleCodePoint(ch) {
    const len = ch.length;
    if (len === 0 || len > 2) return -1;
    const cp = ch.codePointAt(0);
    if (cp <= 0xFFFF ? len !== 1 : len !== 2) return -1;
    if (
      (cp >= 0x0600 && cp <= 0x109F) ||
      (cp >= 0x1100 && cp <= 0x11FF) ||
      (cp >= 0x1780 && cp <= 0x18AF) ||
      (cp >= 0xA800 && cp <= 0xABFF) ||
      (cp >= 0xFB50 && cp <= 0xFEFF)
    ) {
      return -1;
    }
    if (isEmojiChar(ch)) return -1;
    return cp;
  }

  function getSoloAdvanceWidth(measureCtx, fontStyle, ch, localCache) {
    let w = localCache.get(ch);
    if (w !== undefined) return w;
    const key = soloAdvanceCacheKey(fontStyle, ch);
    w = soloAdvanceCache.get(key);
    if (w === undefined) {
      w = measureCtx.measureText(ch).width;
      if (soloAdvanceCache.size >= soloAdvanceCacheLimit) {
        soloAdvanceCache.delete(soloAdvanceCache.keys().next().value);
      }
      soloAdvanceCache.set(key, w);
    }
    localCache.set(ch, w);
    return w;
  }

  function brokenNbspSpaceAdvance(measureCtx) {
    const nbspAdvance = measureCtx.measureText("\u00A0").width;
    const spaceAdvance =
      measureCtx.measureText("M M").width - measureCtx.measureText("MM").width;
    return spaceAdvance > 0 && nbspAdvance < spaceAdvance * 0.5
      ? spaceAdvance
      : null;
  }

  function measureCharsIndividually(measureCtx, run, letterSpacing) {
    const missing = [];
    for (let i = 0; i < run.chars.length; i++) {
      const ch = run.chars[i].char === " " ? "\u00A0" : run.chars[i].char;
      const prevCh =
        i > 0
          ? run.chars[i - 1].char === " "
            ? "\u00A0"
            : run.chars[i - 1].char
          : undefined;
      const key = charAdvanceCacheKey(run.fontStyle, letterSpacing, prevCh, ch);
      if (!charAdvanceCache.has(key))
        missing.push({
          i,
          prevCh,
          ch,
          key,
        });
    }

    if (missing.length) {
      measureCtx.font = canvasFontString(run.fontStyle);
      applyCanvasLanguage(measureCtx, run.fontStyle["font-family"]);
      measureCtx.textBaseline = "alphabetic";
      const spacing = letterSpacing || 0;
      const soloWidths = new Map();
      const fontId = fontIdFromCss(run.fontStyle["font-family"]);
      const kerningFaces = fontId
        ? resolveFontKerningFaces(
            fontId,
            run.fontStyle["font-weight"],
            run.fontStyle["font-style"]
          )
        : null;
      const fontSize = run.fontStyle["font-size"];
      let nbspReplacementAdvance;
      for (let m = 0; m < missing.length; m++) {
        const { prevCh, ch } = missing[m];
        let advance;
        if (ch === "\u00A0" && nbspReplacementAdvance === undefined) {
          nbspReplacementAdvance = brokenNbspSpaceAdvance(measureCtx);
        }
        if (ch === "\u00A0" && nbspReplacementAdvance !== null) {
          let kernPx = 0;
          if (prevCh !== undefined && kerningFaces !== null) {
            const prevCp = singleSimpleCodePoint(prevCh);
            if (prevCp >= 0) {
              const pairInfo = lookupFontKerningPair(kerningFaces, prevCp, 0x0020);
              if (pairInfo) kernPx = pairInfo.kernEm * fontSize;
            }
          }
          advance = nbspReplacementAdvance + kernPx + spacing;
        } else if (prevCh === undefined) {
          advance =
            getSoloAdvanceWidth(measureCtx, run.fontStyle, ch, soloWidths) +
            spacing;
        } else {
          let pairInfo = null;
          if (kerningFaces !== null) {
            const prevCp = singleSimpleCodePoint(prevCh);
            const cp = singleSimpleCodePoint(ch);
            if (prevCp >= 0 && cp >= 0) {
              pairInfo = lookupFontKerningPair(kerningFaces, prevCp, cp);
            }
          }
          if (pairInfo) {
            advance =
              getSoloAdvanceWidth(measureCtx, run.fontStyle, ch, soloWidths) +
              pairInfo.kernEm * fontSize +
              spacing;
          } else {
            const prevWidth = getSoloAdvanceWidth(
              measureCtx,
              run.fontStyle,
              prevCh,
              soloWidths
            );
            const pairWidth = measureCtx.measureText(prevCh + ch).width;
            advance = pairWidth - prevWidth + spacing;
          }
        }
        if (charAdvanceCache.size >= charAdvanceCacheLimit) {
          charAdvanceCache.delete(charAdvanceCache.keys().next().value);
        }
        charAdvanceCache.set(missing[m].key, advance);
      }
    }

    const positions = new Array(run.chars.length);
    let x = 0;
    for (let i = 0; i < run.chars.length; i++) {
      const ch = run.chars[i].char === " " ? "\u00A0" : run.chars[i].char;
      const prevCh =
        i > 0
          ? run.chars[i - 1].char === " "
            ? "\u00A0"
            : run.chars[i - 1].char
          : undefined;
      const key = charAdvanceCacheKey(run.fontStyle, letterSpacing, prevCh, ch);
      const advance = charAdvanceCache.get(key);
      positions[i] = {
        shapedX: x,
        advance,
      };
      x += advance;
    }
    run.positions = positions;
    run.runWidth = x;
  }

  function measureShapedRuns(measureCtx, runs, letterSpacing) {
    for (const run of runs) {
      run.fontStyle = shapingFontStyle(run.style);
      run.text = run.chars
        .map((rc) => (rc.char === " " ? "\u00A0" : rc.char))
        .join("");
      measureCharsIndividually(measureCtx, run, letterSpacing);
      let x = 0;
      for (let i = 0; i < run.chars.length; i++) {
        const rc = run.chars[i];
        const position = run.positions[i];
        position.shapedX = x;
        if (rc.image) {
          const image = requestImageCharacter(rc.image.reference);
          const metrics = imageFontMetrics(run.fontStyle);
          position.advance =
            (image.height ? image.width / image.height : 1) * metrics.height +
            (letterSpacing || 0);
        }
        x += position.advance;
      }
      run.runWidth = x;
    }
  }

  function computeLineHeights(state, richChars, lines, lineSourceHardLine) {
    const defaultLineHeight = state.baseStyle.size * state.lineSpacing;
    const heights = new Array(lines.length).fill(defaultLineHeight);
    if (state.lineHeightUsesDefaultSize || !lines.length) return heights;

    const lineSizes = new Array(lines.length).fill(0);
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      let largest = 0;
      for (let ci = 0; ci < line.length; ci++) {
        const rc = line[ci];
        if (rc.image) continue;
        const size = Number(rc.size);
        if (size > largest) largest = size;
      }
      lineSizes[li] = largest;
    }

    const markers = richChars.minLineSizes;
    if (markers && markers.length) {
      const lineStarts = new Array(lines.length).fill(0);
      for (let li = 1; li < lines.length; li++) {
        lineStarts[li] =
          lineSourceHardLine[li] === lineSourceHardLine[li - 1]
            ? lineStarts[li - 1] + lines[li - 1].length
            : 0;
      }
      let hardLine = 0;
      let offset = 0;
      let markerIndex = 0;
      let cursor = 0;
      for (let index = 0; index <= richChars.length; index++) {
        while (
          markerIndex < markers.length &&
          markers[markerIndex].index <= index
        ) {
          while (
            cursor + 1 < lines.length &&
            (lineSourceHardLine[cursor + 1] < hardLine ||
              (lineSourceHardLine[cursor + 1] === hardLine &&
                lineStarts[cursor + 1] <= offset))
          )
            cursor++;
          if (markers[markerIndex].size > lineSizes[cursor])
            lineSizes[cursor] = markers[markerIndex].size;
          markerIndex++;
        }
        if (index < richChars.length) {
          if (richChars[index].char === "\n") {
            hardLine++;
            offset = 0;
          } else {
            offset++;
          }
        }
      }
    }

    for (let li = 0; li < lines.length; li++) {
      const size = lineSizes[li] > 0 ? lineSizes[li] : state.baseStyle.size;
      heights[li] = size * state.lineSpacing;
    }
    return heights;
  }

  const zeroWidthFormatChars = new Set(["\u200B", "\u00AD", "\u2060", "\uFEFF"]);

  const lineBreakWordSegmenter =
    typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter(undefined, { granularity: "word" })
      : null;

  const lineBreakSets = {
    breakAfter: new Set([
      0x09, 0xad, 0x58a, 0x5be, 0x964, 0x965, 0xe5a, 0xe5b, 0x1680, 0x2000,
      0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2008, 0x2009, 0x200a,
      0x2010, 0x2012, 0x2013, 0x2027, 0x205f, 0x3000, 0x7c,
    ]),
    breakBefore: new Set([0xb4, 0x1ffd, 0x2c8, 0x2cc, 0x2df]),
    glue: new Set([0xa0, 0x202f, 0x2007, 0x2011, 0x180e, 0x34f]),
    inseparable: new Set([0x2024, 0x2025, 0x2026, 0xfe19]),
    infix: new Set([
      0x2c, 0x2e, 0x3a, 0x3b, 0x37e, 0x589, 0x60c, 0x60d, 0x7f8, 0x2044,
      0xfe10, 0xfe13, 0xfe14,
    ]),
    exclamation: new Set([
      0x21, 0x3f, 0x5c6, 0x61b, 0x61e, 0x61f, 0x6d4, 0x7f9, 0xf0d, 0xff01,
      0xff1f,
    ]),
    nonstarter: new Set([
      0x17d6, 0x203c, 0x203d, 0x2047, 0x2048, 0x2049, 0x3005, 0x301c, 0x303b,
      0x303c, 0x309b, 0x309c, 0x309d, 0x309e, 0x30a0, 0x30fb, 0x30fd, 0x30fe,
      0xfe54, 0xfe55, 0xff1a, 0xff1b, 0xff65, 0xff9e, 0xff9f,
    ]),
    closePunctuation: new Set([
      0x3001, 0x3002, 0xfe11, 0xfe12, 0xfe50, 0xfe52, 0xff0c, 0xff0e, 0xff61,
      0xff64,
    ]),
    postfix: new Set([
      0x25, 0xa2, 0xb0, 0x60b, 0x66a, 0x2030, 0x2031, 0x2032, 0x2033, 0x2034,
      0x2035, 0x2036, 0x2037, 0x20a7, 0x2103, 0x2109, 0xfdfc, 0xfe6a, 0xff05,
      0xffe0,
    ]),
    prefix: new Set([0x2b, 0x5c, 0xb1, 0x2116, 0x2212, 0x2213]),
    openExtra: new Set([0xa1, 0xbf, 0x2e18]),
  };

  const lineBreakPatterns = {
    open: /^\p{Ps}/u,
    close: /^\p{Pe}/u,
    initialQuote: /^\p{Pi}/u,
    finalQuote: /^\p{Pf}/u,
    digit: /^\p{Nd}/u,
    currency: /^\p{Sc}/u,
    hebrew: /^(?=\p{L})\p{Script=Hebrew}/u,
    southEastAsian:
      /^[\u0E00-\u0EFF\u1000-\u109F\u1780-\u17FF\u1950-\u19DF\u1A20-\u1AAF\uA9E0-\uA9FF\uAA60-\uAADF]/u,
    pictographic: /^\p{Extended_Pictographic}/u,
  };

  const lineBreakNumericPairs = new Set([
    "CL|PO",
    "CP|PO",
    "CL|PR",
    "CP|PR",
    "NU|PO",
    "NU|PR",
    "PO|OP",
    "PO|NU",
    "PR|OP",
    "PR|NU",
    "HY|NU",
    "IS|NU",
    "NU|NU",
    "SY|NU",
  ]);
  const lineBreakFinalQuoteFollowers = new Set([
    "SP",
    "GL",
    "WJ",
    "CL",
    "QU",
    "QI",
    "QF",
    "CP",
    "EX",
    "IS",
    "SY",
    "ZW",
  ]);
  const lineBreakQuoteStartContext = new Set([
    "OP",
    "QU",
    "QI",
    "QF",
    "GL",
    "SP",
    "ZW",
  ]);
  const lineBreakClassCache = new Map();

  function isIdeographicCodePoint(cp) {
    return (
      (cp >= 0x1100 && cp <= 0x11ff) ||
      (cp >= 0x2e80 && cp <= 0x2fff) ||
      (cp >= 0x3040 && cp <= 0x33ff) ||
      (cp >= 0x3400 && cp <= 0x4dbf) ||
      (cp >= 0x4e00 && cp <= 0xa4cf) ||
      (cp >= 0xa960 && cp <= 0xa97f) ||
      (cp >= 0xac00 && cp <= 0xd7ff) ||
      (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xfe30 && cp <= 0xfe4f) ||
      (cp >= 0xff00 && cp <= 0xffef) ||
      (cp >= 0x1b000 && cp <= 0x1b16f) ||
      (cp >= 0x20000 && cp <= 0x3fffd)
    );
  }

  function computeLineBreakClass(char) {
    const cp = char.codePointAt(0);
    if (cp === 0x20) return "SP";
    if (cp === 0x200b) return "ZW";
    if (cp === 0x2060 || cp === 0xfeff) return "WJ";
    if (lineBreakSets.glue.has(cp)) return "GL";
    if (cp === 0x2d) return "HY";
    if (lineBreakSets.breakAfter.has(cp)) return "BA";
    if (cp === 0x2014) return "B2";
    if (lineBreakSets.breakBefore.has(cp)) return "BB";
    if (lineBreakSets.inseparable.has(cp)) return "IN";
    if (lineBreakSets.infix.has(cp)) return "IS";
    if (cp === 0x2f) return "SY";
    if (lineBreakSets.exclamation.has(cp)) return "EX";
    if (cp === 0x29 || cp === 0x5d) return "CP";
    if (lineBreakSets.nonstarter.has(cp)) return "NS";
    if (lineBreakSets.closePunctuation.has(cp)) return "CL";
    if (lineBreakSets.postfix.has(cp)) return "PO";
    if (lineBreakSets.prefix.has(cp)) return "PR";
    if (cp === 0x22 || cp === 0x27) return "QU";
    if (lineBreakSets.openExtra.has(cp) || lineBreakPatterns.open.test(char))
      return "OP";
    if (lineBreakPatterns.close.test(char)) return "CL";
    if (lineBreakPatterns.initialQuote.test(char)) return "QI";
    if (lineBreakPatterns.finalQuote.test(char)) return "QF";
    if (cp === 0x66b || cp === 0x66c) return "NU";
    if (lineBreakPatterns.digit.test(char))
      return cp >= 0xff10 && cp <= 0xff19 ? "ID" : "NU";
    if (lineBreakPatterns.currency.test(char)) return "PR";
    if (lineBreakPatterns.hebrew.test(char)) return "HL";
    if (lineBreakWordSegmenter && lineBreakPatterns.southEastAsian.test(char))
      return "SA";
    if (isIdeographicCodePoint(cp)) return "ID";
    if (cp >= 0x1f000 && lineBreakPatterns.pictographic.test(char)) return "ID";
    return "AL";
  }

  function lineBreakClass(char) {
    let cached = lineBreakClassCache.get(char);
    if (cached !== undefined) return cached;
    cached = computeLineBreakClass(char);
    if (lineBreakClassCache.size >= 8192) lineBreakClassCache.clear();
    lineBreakClassCache.set(char, cached);
    return cached;
  }

  function isQuoteLineBreakClass(cls) {
    return cls === "QU" || cls === "QI" || cls === "QF";
  }

  function markSouthEastAsianRuns(chars, classes) {
    let marks = null;
    const count = classes.length;
    let i = 0;
    while (i < count) {
      if (classes[i] !== "SA") {
        i++;
        continue;
      }
      let end = i;
      while (end < count && classes[end] === "SA") end++;
      if (!marks) marks = new Uint8Array(count);
      const offsets = [];
      let text = "";
      for (let k = i; k < end; k++) {
        offsets.push(text.length);
        text += chars[k].char;
      }
      const boundaries = new Set();
      for (const segment of lineBreakWordSegmenter.segment(text)) {
        boundaries.add(segment.index + segment.segment.length);
      }
      for (let k = i; k < end; k++) {
        const stop = k + 1 < end ? offsets[k + 1] : text.length;
        marks[k] = boundaries.has(stop) ? 2 : 1;
        classes[k] = "AL";
      }
      i = end;
    }
    return marks;
  }

  function breakAllowedAfter(
    chars,
    classes,
    quoteStart,
    southEastAsian,
    i,
    lastNonSpace
  ) {
    const before = classes[i];
    const after = classes[i + 1];
    const reach = lastNonSpace >= 0 ? classes[lastNonSpace] : "SOT";
    if (southEastAsian && southEastAsian[i] && southEastAsian[i + 1])
      return southEastAsian[i] === 2;
    if (after === "SP" || after === "ZW") return false;
    if (reach === "ZW") return true;
    if (before === "WJ" || after === "WJ") return false;
    if (before === "GL") return false;
    if (
      after === "GL" &&
      before !== "SP" &&
      before !== "BA" &&
      before !== "HY"
    )
      return false;
    if (after === "CL" || after === "CP" || after === "EX" || after === "SY")
      return false;
    if (reach === "OP") return false;
    if (reach === "QI" && quoteStart[lastNonSpace]) return false;
    if (after === "QF") {
      const next = i + 2 < classes.length ? classes[i + 2] : "EOT";
      if (next === "EOT" || lineBreakFinalQuoteFollowers.has(next))
        return false;
    }
    if (before === "SP" && after === "IS" && classes[i + 2] === "NU")
      return true;
    if (after === "IS") return false;
    if ((reach === "CL" || reach === "CP") && after === "NS") return false;
    if (reach === "B2" && after === "B2") return false;
    if (before === "SP") return true;
    if (isQuoteLineBreakClass(before) || isQuoteLineBreakClass(after))
      return false;
    if (
      (before === "HY" || chars[i].char === "\u2010") &&
      (i === 0 ||
        classes[i - 1] === "SP" ||
        classes[i - 1] === "ZW" ||
        classes[i - 1] === "GL") &&
      (after === "AL" || after === "HL")
    )
      return false;
    if (after === "BA" || after === "HY" || after === "NS" || before === "BB")
      return false;
    if (
      (before === "HY" || before === "BA") &&
      i > 0 &&
      classes[i - 1] === "HL"
    )
      return false;
    if (before === "SY" && after === "HL") return false;
    if (after === "IN") return false;
    if ((before === "AL" || before === "HL") && after === "NU") return false;
    if (before === "NU" && (after === "AL" || after === "HL")) return false;
    if (before === "PR" && after === "ID") return false;
    if (before === "ID" && after === "PO") return false;
    if (
      (before === "PR" || before === "PO") &&
      (after === "AL" || after === "HL")
    )
      return false;
    if (
      (before === "AL" || before === "HL") &&
      (after === "PR" || after === "PO")
    )
      return false;
    if (lineBreakNumericPairs.has(before + "|" + after)) return false;
    if ((before === "AL" || before === "HL") && (after === "AL" || after === "HL"))
      return false;
    if (before === "IS" && (after === "AL" || after === "HL")) return false;
    if (
      (before === "AL" || before === "HL" || before === "NU") &&
      after === "OP" &&
      chars[i + 1].char.codePointAt(0) < 0x2e80
    )
      return false;
    if (
      before === "CP" &&
      (after === "AL" || after === "HL" || after === "NU") &&
      chars[i].char.codePointAt(0) < 0x2e80
    )
      return false;
    return true;
  }

  function lineBreakOpportunities(chars) {
    const count = chars.length;
    const result = new Uint8Array(count);
    if (!count) return result;
    const classes = new Array(count);
    for (let i = 0; i < count; i++) {
      const rc = chars[i];
      classes[i] = rc.image ? "ID" : lineBreakClass(rc.char);
    }
    const southEastAsian = markSouthEastAsianRuns(chars, classes);
    const quoteStart = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      if (classes[i] !== "QI") continue;
      if (i === 0 || lineBreakQuoteStartContext.has(classes[i - 1]))
        quoteStart[i] = 1;
    }
    let lastNonSpace = -1;
    for (let i = 0; i < count - 1; i++) {
      if (classes[i] !== "SP") lastNonSpace = i;
      result[i] = breakAllowedAfter(
        chars,
        classes,
        quoteStart,
        southEastAsian,
        i,
        lastNonSpace
      )
        ? 1
        : 0;
    }
    result[count - 1] = 1;
    return result;
  }

  function measureHyphenAdvance(measureCtx, rc, letterSpacing) {
    const probe = {
      char: "-",
      size: rc.size,
      font: rc.font,
      bold: rc.bold,
      italic: rc.italic,
    };
    const run = {
      chars: [probe],
      style: probe,
      fontStyle: shapingFontStyle(probe),
    };
    measureCharsIndividually(measureCtx, run, letterSpacing);
    return run.positions[0].advance * (rc.dimensionScaleX || 1);
  }

  function wrapHardLine(measureCtx, hardLine, wrapLimit, letterSpacing) {
    const count = hardLine.length;
    if (!count || !Number.isFinite(wrapLimit)) {
      for (let i = 0; i < count; i++) hardLine[i]._hang = false;
      return [{ chars: hardLine, softWrapped: false }];
    }

    const opportunities = lineBreakOpportunities(hardLine);
    const tolerance = 0.001;
    const result = [];
    const advanceOf = (rc) => (rc._width || 0) + (rc._trailingCollapse || 0);

    const emit = (from, to, hyphen) => {
      const chars = hardLine.slice(from, to);
      for (let k = 0; k < chars.length; k++) chars[k]._hang = false;
      if (hyphen > 0 && chars.length) {
        const last = chars[chars.length - 1];
        chars[chars.length - 1] = Object.assign({}, last, {
          char: "-",
          _width: hyphen,
          _hang: false,
        });
      }
      const softWrapped = to < count;
      if (softWrapped) {
        for (let k = chars.length - 1; k >= 0 && chars[k].char === " "; k--)
          chars[k]._hang = true;
      }
      result.push({ chars, softWrapped });
    };

    let lineStart = 0;
    let width = 0;
    let trailing = 0;
    let candidates = [];
    const addCandidate = (index) => {
      const rc = hardLine[index];
      candidates.push({
        index,
        width: width - trailing,
        hyphen:
          rc.char === "\u00AD"
            ? measureHyphenAdvance(measureCtx, rc, letterSpacing)
            : 0,
      });
    };

    let i = 0;
    while (i < count) {
      const rc = hardLine[i];
      const advance = advanceOf(rc);
      const hangs = rc.char === " ";
      if (!hangs && i > lineStart && width + advance > wrapLimit + tolerance) {
        let chosen = null;
        while (candidates.length) {
          const candidate = candidates.pop();
          if (
            !candidate.hyphen ||
            candidate.width + candidate.hyphen <= wrapLimit + tolerance
          ) {
            chosen = candidate;
            break;
          }
        }
        const breakAt = chosen ? chosen.index + 1 : i;
        emit(lineStart, breakAt, chosen ? chosen.hyphen : 0);
        lineStart = breakAt;
        width = 0;
        trailing = 0;
        candidates = [];
        for (let k = lineStart; k < i; k++) {
          const moved = hardLine[k];
          const movedAdvance = advanceOf(moved);
          width += movedAdvance;
          trailing = moved.char === " " ? trailing + movedAdvance : 0;
          if (opportunities[k]) addCandidate(k);
        }
        continue;
      }
      width += advance;
      trailing = hangs ? trailing + advance : 0;
      if (opportunities[i] && i < count - 1) addCandidate(i);
      i++;
    }
    emit(lineStart, count, 0);
    return result;
  }

  function hardLineListIndent(state, hardLine) {
    if (!state.listingPadding) return 0;
    const start = hardLine
      .map((rc) => rc.char)
      .join("")
      .match(/^\s*(?:\d+[.)]|[-–—'’])\s+/u);
    return start ? state.baseStyle.size * 0.75 : 0;
  }

  function measureRichText(measureCtx, richChars, state) {
    const hardLines = [[]];
    for (const rc of richChars) {
      if (rc.char === "\n") {
        hardLines.push([]);
      } else {
        hardLines[hardLines.length - 1].push(rc);
      }
    }

    const hardLineRunsCache = [];
    let globalIndex = 0;
    for (const line of hardLines) {
      const runs = splitShapingRuns(line, globalIndex);
      if (runs.length) measureShapedRuns(measureCtx, runs, state.letterSpacing);
      for (const run of runs) {
        for (let i = 0; i < run.chars.length; i++) {
          run.chars[i]._width = zeroWidthFormatChars.has(run.chars[i].char)
            ? 0
            : run.positions[i].advance * (run.chars[i].dimensionScaleX || 1);
        }
      }
      hardLineRunsCache.push(runs);
      globalIndex += line.length + 1;
    }

    const lines = [];
    const lineWidths = [];
    const lineRuns = [];
    const charsByTag = new Map();

    let maxWidth = 0;
    const wrapLimit =
      state.wordWrap !== false && state.maxWidth && state.maxWidth > 0
        ? state.maxWidth
        : Infinity;
    const wrappedLineSourceHardLine = [];
    const lineSourceHardLine = [];

    const lineSoftWrapped = [];
    for (
      let hardLineIndex = 0;
      hardLineIndex < hardLines.length;
      hardLineIndex++
    ) {
      const hardLine = hardLines[hardLineIndex];
      const linesBeforeThisHardLine = lines.length;
      const wrappedLines = wrapHardLine(
        measureCtx,
        hardLine,
        Math.max(1, wrapLimit - hardLineListIndent(state, hardLine)),
        state.letterSpacing
      );
      for (const wrappedLine of wrappedLines) {
        let wrappedWidth = 0;
        for (const rc of wrappedLine.chars) {
          wrappedWidth += (rc._width || 0) + (rc._trailingCollapse || 0);
        }
        lineSourceHardLine[lines.length] = hardLineIndex;
        lines.push(wrappedLine.chars);
        lineSoftWrapped.push(wrappedLine.softWrapped);
        lineWidths.push(wrappedWidth);
        if (wrappedWidth > maxWidth) maxWidth = wrappedWidth;
      }

      if (lines.length - linesBeforeThisHardLine === 1) {
        wrappedLineSourceHardLine[linesBeforeThisHardLine] = hardLineIndex;
      }
    }

    const lineListIndents = lines.map((line, lineIndex) =>
      hardLineListIndent(state, hardLines[lineSourceHardLine[lineIndex]] || [])
    );

    const arrangementBounds = new Map();
    for (const rc of richChars) {
      if (!rc.arrangement || !rc.arrangementOffset) continue;
      let bounds = arrangementBounds.get(rc.arrangement.id);
      const halfAdvance = (rc._width || 0) / 2;
      if (!bounds) {
        bounds = {
          minX: rc.arrangementOffset.x - halfAdvance,
          maxX: rc.arrangementOffset.x + halfAdvance,
        };
        arrangementBounds.set(rc.arrangement.id, bounds);
      } else {
        bounds.minX = Math.min(
          bounds.minX,
          rc.arrangementOffset.x - halfAdvance
        );
        bounds.maxX = Math.max(
          bounds.maxX,
          rc.arrangementOffset.x + halfAdvance
        );
      }
    }

    const lineTextWidths = [];
    const lineBounds = [];
    const lineArrangementYBounds = [];
    const lineHasArrangement = [];
    maxWidth = 0;
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const bounds = { minX: 0, maxX: 0 };
      const yBounds = { minY: 0, maxY: 0 };
      const arrangementStarts = new Map();
      let hasArrangement = false;
      let flowX = lineListIndents[li];
      let hangStartX = null;
      for (const rc of line) {
        if (!rc.arrangementOffset) continue;
        hasArrangement = true;
        yBounds.minY = Math.min(yBounds.minY, rc.arrangementOffset.y);
        yBounds.maxY = Math.max(yBounds.maxY, rc.arrangementOffset.y);
      }
      for (let ci = 0; ci < line.length; ci++) {
        const rc = line[ci];
        if (rc.arrangementOffset && rc.arrangement) {
          let start = arrangementStarts.get(rc.arrangement.id);
          if (start === undefined) {
            const arrangementBoundsForLine = arrangementBounds.get(
              rc.arrangement.id
            );
            if (!arrangementBoundsForLine) continue;
            start = flowX - arrangementBoundsForLine.minX;
            arrangementStarts.set(rc.arrangement.id, start);
            flowX +=
              arrangementBoundsForLine.maxX - arrangementBoundsForLine.minX;
          }
          rc._flowCenterX = start + rc.arrangementOffset.x;
        } else {
          if (rc._hang && hangStartX === null) hangStartX = flowX;
          rc._flowCenterX = flowX + (rc._width || 0) / 2;
          flowX += (rc._width || 0) + (rc._trailingCollapse || 0);
        }
      }
      const visibleEndX = hangStartX === null ? flowX : hangStartX;
      bounds.maxX = visibleEndX;
      lineTextWidths.push(visibleEndX);
      lineBounds.push(bounds);
      lineArrangementYBounds.push(yBounds);
      lineHasArrangement.push(hasArrangement);
      lineWidths[li] = visibleEndX;
      maxWidth = Math.max(maxWidth, lineWidths[li]);
    }

    const lineHeights = computeLineHeights(
      state,
      richChars,
      lines,
      lineSourceHardLine
    );
    const lineCenterBases = new Array(lines.length);
    let lineTop = 0;
    for (let li = 0; li < lines.length; li++) {
      lineCenterBases[li] = lineTop + lineHeights[li] / 2;
      lineTop += lineHeights[li];
    }
    const lineVerticalOffsets = new Array(lines.length).fill(0);
    const lineImageHeightExtras = lines.map((line, li) => {
      let imageHeight = 0;
      for (const rc of line) {
        if (!rc.image) continue;
        const metrics = imageFontMetrics(shapingFontStyle(rc));
        imageHeight = Math.max(
          imageHeight,
          metrics.height * (rc.dimensionScaleY || 1)
        );
      }
      return Math.max(
        0,
        imageHeight + state.baseStyle.size * 0.4 - lineHeights[li]
      );
    });
    if (lineImageHeightExtras.length)
      lineVerticalOffsets[0] = lineImageHeightExtras[0] / 2;
    for (let li = 1; li < lines.length; li++) {
      const previousBounds = lineArrangementYBounds[li - 1];
      const currentBounds = lineArrangementYBounds[li];
      const extraSpacing = Math.max(
        0,
        currentBounds.maxY - previousBounds.minY
      );
      lineVerticalOffsets[li] =
        lineVerticalOffsets[li - 1] +
        extraSpacing +
        (lineImageHeightExtras[li - 1] + lineImageHeightExtras[li]) / 2;
    }
    let contentMinY = Infinity;
    let contentMaxY = -Infinity;
    for (let li = 0; li < lines.length; li++) {
      const lineCenterY = lineCenterBases[li] + lineVerticalOffsets[li];
      const bounds = lineArrangementYBounds[li];
      const lineHalfHeight = (lineHeights[li] + lineImageHeightExtras[li]) / 2;
      contentMinY = Math.min(
        contentMinY,
        lineCenterY - bounds.maxY - lineHalfHeight
      );
      contentMaxY = Math.max(
        contentMaxY,
        lineCenterY - bounds.minY + lineHalfHeight
      );
    }
    const totalHeight = lines.length ? contentMaxY - contentMinY : 0;
    const lineVerticalOriginOffset = lines.length
      ? totalHeight / 2 - (contentMinY + contentMaxY) / 2
      : 0;

    globalIndex = 0;
    let hardLineIndex = 0;
    let charsProcessed = 0;

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const sourceHardLine = wrappedLineSourceHardLine[li];
      const runs =
        sourceHardLine !== undefined
          ? hardLineRunsCache[sourceHardLine]
          : splitShapingRuns(line, globalIndex);

      let runStartX = lineListIndents[li];
      for (const run of runs) {
        run.fontStyle = shapingFontStyle(run.style);
        run.runStartX = runStartX;
        run.positions = [];
        let charX = 0;
        for (let i = 0; i < run.chars.length; i++) {
          const rc = run.chars[i];
          const w = rc._width;
          run.positions.push({
            shapedX: charX,
            advance: w,
          });
          addTagIndex(charsByTag, run.startIndex + i, rc.tags);
          const cursorAdvance = rc._trailingCollapse
            ? w + rc._trailingCollapse
            : w;
          charX += cursorAdvance;
          runStartX += cursorAdvance;
        }
        run.runWidth = runStartX - run.runStartX;
      }

      lineRuns.push(runs);
      globalIndex += line.length;
      charsProcessed += line.length;

      if (charsProcessed >= hardLines[hardLineIndex].length) {
        globalIndex++;
        charsProcessed = 0;
        hardLineIndex++;
      }
    }

    let maxShadowExtent = 0;
    for (const rc of richChars) {
      const charShadow = rc.shadow;
      if (!charShadow) continue;
      const extentX =
        Scratch.Cast.toNumber(charShadow.blur) * 3 +
        Math.abs(Scratch.Cast.toNumber(charShadow.offsetX));
      const extentY =
        Scratch.Cast.toNumber(charShadow.blur) * 3 +
        Math.abs(Scratch.Cast.toNumber(charShadow.offsetY));
      if (extentX > maxShadowExtent) maxShadowExtent = extentX;
      if (extentY > maxShadowExtent) maxShadowExtent = extentY;
    }

    let maxBorderExtent = 0;
    for (const rc of richChars) {
      const charBorder = rc.border;
      if (!charBorder) continue;
      const size = Scratch.Cast.toNumber(charBorder.size);
      if (size > maxBorderExtent) maxBorderExtent = size;
    }

    let maxBlurExtent = 0;
    for (const rc of richChars) {
      const extent =
        (Scratch.Cast.toNumber(rc.blur) / 100) * (rc.size || base.size) * 2.5;
      if (extent > maxBlurExtent) maxBlurExtent = extent;
    }

    let arrangementExtentX = 0;
    let arrangementExtentY = 0;
    for (const rc of richChars) {
      if (!rc.arrangementOffset) continue;
      arrangementExtentX = Math.max(
        arrangementExtentX,
        Math.abs(rc.arrangementOffset.x)
      );
      arrangementExtentY = Math.max(
        arrangementExtentY,
        Math.abs(rc.arrangementOffset.y)
      );
    }

    return {
      lines,
      lineWidths,
      lineTextWidths,
      lineBounds,
      lineHasArrangement,
      lineVerticalOffsets,
      lineHeights,
      lineCenterBases,
      lineSoftWrapped,
      lineVerticalOriginOffset,
      totalHeight,
      maxWidth,
      lineRuns,
      charsByTag,
      maxShadowExtent,
      maxBorderExtent,
      maxBlurExtent,
      dimensions: richChars.dimensions,
      arrangementExtentX,
      arrangementExtentY,
      hasArrangement:
        arrangementExtentX > 0 ||
        arrangementExtentY > 0 ||
        richChars.some((rc) => !!rc.arrangementOffset),
    };
  }

  function getLineAlignmentShift(align, effectiveWidth, bounds) {
    if (align === "left" || align === "justify")
      return -effectiveWidth / 2 - bounds.minX;
    if (align === "right") return effectiveWidth / 2 - bounds.maxX;
    return -(bounds.minX + bounds.maxX) / 2;
  }

  function clearTypingBox(state) {
    state.typingFullRaw = null;
    state.typingBoxKey = null;
    state.typingBoxWidth = 0;
    state.typingBoxHeight = 0;
    state.typingBoxLineWidths = null;
    state.typingBoxGradientSpans = null;
  }

  function shapeKeyForText(state, rawText) {
    const prev = state.rawText;
    state.rawText = rawText;
    const key = getShapeKey(state);
    state.rawText = prev;
    return key;
  }

  function getGlyphShapeForFontStyle(char, fontStyleObj) {
    const imageInfo = imageCharacterTokens.get(char);
    if (imageInfo) {
      const image = requestImageCharacter(imageInfo.reference);
      const scale = Math.max(1, destScale);
      const key = fontStyleObj["font-size"] + "\u0001" + scale;
      const cached = image.shapes.get(key);
      if (cached) return cached;
      const metrics = imageFontMetrics(fontStyleObj, scale);
      const height = Math.max(1, Math.round(metrics.height * scale));
      const width = Math.max(
        1,
        Math.round(height * (image.height ? image.width / image.height : 1))
      );
      const canvas =
        typeof OffscreenCanvas === "function"
          ? new OffscreenCanvas(width, height)
          : document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = globalImageSmoothing;
      if (image.canvas) ctx.drawImage(image.canvas, 0, 0, width, height);
      const shape = {
        canvas,
        tinted: new Map(),
        shadows: new Map(),
        blurred: new Map(),
        advance: width / scale,
        baselineOriginXEm: 0,
        baselineOriginYEm:
          height / (2 * scale) + (metrics.ascent - metrics.descent) / 2,
        fontAscentEm: metrics.ascent,
        fontDescentEm: metrics.descent,
        isColorGlyph: true,
        isImage: true,
        bytes: width * height * 4,
      };
      image.shapes.set(key, shape);
      return shape;
    }
    return getGlyphShape(
      char,
      fontStyleObj["font-family"],
      fontStyleObj["font-size"],
      fontStyleObj["font-weight"],
      fontStyleObj["font-style"]
    );
  }

  function computeFinalGradientSpans(state, measured) {
    const spans = new Map();
    if (!measured.lines.length) return spans;

    const totalHeight = measured.totalHeight;
    const textStartY = -totalHeight / 2;
    const effectiveWidth = Math.max(
      state.maxWidth && state.maxWidth > 0 ? state.maxWidth : measured.maxWidth,
      measured.maxWidth
    );

    let groupOccurrenceIndex = null;
    let groupChars = null;
    let box = emptyAABB();

    const flushGroup = () => {
      if (!groupChars || !groupChars.length) return;
      if (aabbIsFinite(box)) {
        const spanW = Math.max(1, box.maxX - box.minX);
        const spanH = Math.max(1, box.maxY - box.minY);
        for (const gc of groupChars) {
          spans.set(gc.charIndex, {
            spanW,
            spanH,
            localOffsetXPx: gc.px - box.minX,
            localOffsetYPx: gc.py - box.minY,
          });
        }
      }
      groupOccurrenceIndex = null;
      groupChars = null;
      box = emptyAABB();
    };

    for (let li = 0; li < measured.lines.length; li++) {
      const runs = measured.lineRuns[li];
      const textLineW = measured.lineTextWidths[li];
      const lineBounds = measured.lineBounds[li];
      const bounds = {
        minX: lineBounds.minX,
        maxX: Math.max(lineBounds.maxX, textLineW),
      };
      const lineShift = getLineAlignmentShift(
        state.align,
        effectiveWidth,
        bounds
      );
      const lineHasArrangement = measured.lineHasArrangement[li];
      const lineX = lineShift;

      const baseCenterY =
        textStartY +
        measured.lineVerticalOriginOffset +
        measured.lineCenterBases[li] +
        measured.lineVerticalOffsets[li];

      for (const run of runs) {
        const runOriginX = lineX + run.runStartX;

        for (let i = 0; i < run.chars.length; i++) {
          const rc = run.chars[i];
          const pos = run.positions[i];
          const occurrenceIndex = rc.gradient ? rc.gradientOccurrenceIndex : -1;

          if (occurrenceIndex == null || occurrenceIndex < 0) {
            flushGroup();
            continue;
          }

          if (groupOccurrenceIndex !== occurrenceIndex) {
            flushGroup();
            groupOccurrenceIndex = occurrenceIndex;
            groupChars = [];
          }

          const ch = rc.char === " " ? "\u00A0" : rc.char;
          const charIndex = run.startIndex + i;
          if (ch === "\u00A0" || ch === "") {
            groupChars.push({ charIndex, px: 0, py: 0 });
            continue;
          }

          const shape = getGlyphShapeForFontStyle(ch, run.fontStyle);
          if (!shape) continue;

          const charCenterX = lineHasArrangement
            ? lineShift + rc._flowCenterX
            : runOriginX + pos.shapedX + pos.advance / 2;
          const charCenterY =
            baseCenterY - (rc.arrangementOffset ? rc.arrangementOffset.y : 0);
          const advanceCenterXEm = shape.baselineOriginXEm + shape.advance / 2;
          const baselineYFromLineCenter =
            (shape.fontAscentEm - shape.fontDescentEm) / 2;
          const dimensionScaleX = rc.dimensionScaleX || 1;
          const dimensionScaleY = rc.dimensionScaleY || 1;
          const drawXEm = charCenterX - advanceCenterXEm * dimensionScaleX;
          const drawYEm =
            charCenterY +
            baselineYFromLineCenter -
            shape.baselineOriginYEm * dimensionScaleY;
          const px = Math.round(drawXEm * destScale);
          const py = Math.round(drawYEm * destScale);
          const w = shape.canvas.width;
          const h = shape.canvas.height;
          const scaledMinX = px;
          const scaledMaxX = px + w * dimensionScaleX;
          const padYPx =
            (shape.baselineOriginYEm - shape.fontAscentEm) * destScale;
          const inkTop = py + padYPx * dimensionScaleY;
          const inkBottom = py + (h - padYPx) * dimensionScaleY;

          groupChars.push({ charIndex, px, py });
          expandAABBToPoint(box, scaledMinX, inkTop);
          expandAABBToPoint(box, scaledMaxX, inkBottom);
        }
      }
    }
    flushGroup();

    return spans;
  }

  function ensureTypingBox(state) {
    if (!state.typingFullRaw) return;
    const key = shapeKeyForText(state, state.typingFullRaw);
    if (state.typingBoxKey === key) return;
    const richChars = parseRichText(state.typingFullRaw, state.baseStyle);
    applyCharacterStyleOverrides(richChars, state.charStyleOverrides);
    const measured = measureRichText(glyphMeasureCtx, richChars, state);
    state.typingBoxKey = key;
    state.typingBoxWidth = measured.maxWidth;
    state.typingBoxHeight = measured.totalHeight;
    state.typingBoxLineWidths = measured.lineWidths;
    state.typingBoxGradientSpans = computeFinalGradientSpans(state, measured);
  }

  function getExactTextDimensions(state) {
    const richChars = parseRichText(state.rawText, state.baseStyle);
    applyCharacterStyleOverrides(richChars, state.charStyleOverrides);
    const measured = measureRichText(glyphMeasureCtx, richChars, state);
    let width = measured.maxWidth;
    let height = measured.totalHeight;

    ensureTypingBox(state);
    if (state.typingBoxWidth > width) width = state.typingBoxWidth;
    if (state.typingBoxHeight > height) height = state.typingBoxHeight;

    if (state.wordWrap !== false && state.maxWidth && state.maxWidth > 0)
      width = Math.min(width, state.maxWidth);
    if (state.maxHeight && state.maxHeight > 0)
      height = Math.min(height, state.maxHeight);
    return {
      width,
      height,
    };
  }

  function getExactTextDimensionsForTarget(target) {
    const state = getState(target);
    return getExactTextDimensions(state);
  }

  function fingerprintPaintOps(paintOps, docW, docH, align, dimensions) {
    let hash = (docW * 2654435761) ^ (docH * 40503);
    hash = (hash * 33) ^ hashString(align);
    if (dimensions) {
      hash = (hash * 33) ^ ((dimensions.width * 1000) | 0);
      hash = (hash * 33) ^ ((dimensions.height * 1000) | 0);
    }
    hash = (hash * 33) ^ paintOps.length;
    for (let i = 0; i < paintOps.length; i++) {
      const op = paintOps[i];
      hash = (hash * 33) ^ hashString(op.text);
      hash = (hash * 33) ^ Math.round(op.x * destScale * 4);
      hash = (hash * 33) ^ Math.round(op.y * destScale * 4);
      hash = (hash * 33) ^ ((op.rotation * 100) | 0);
      hash = (hash * 33) ^ ((op.opacity * 1000) | 0);
      hash = (hash * 33) ^ ((op.scale * 1000) | 0);
      hash = (hash * 33) ^ hashString(op.color);
      hash = (hash * 33) ^ op.font.styleHash;
      hash = (hash * 33) ^ ((op.font["font-size"] * 100) | 0);
      hash = (hash * 33) ^ ((op.letterSpacing * 100) | 0);
      hash = (hash * 33) ^ (op.underline ? 1 : 0);
      hash = (hash * 33) ^ (op.strike ? 1 : 0);
      hash = (hash * 33) ^ ((op.blur * 100) | 0);
      hash = (hash * 33) ^ ((op.layer * 100) | 0);
      hash = (hash * 33) ^ (op.fx ? op.fx.hash : 0x7e7e);
      hash = fingerprintMaskInto(hash, op.mask);
      hash = fingerprintGradientInto(hash, op.gradient);
      hash = fingerprintShadowInto(hash, op.shadow);
      hash = fingerprintBorderInto(hash, op.border);
    }
    return hash | 0;
  }

  function fingerprintBorderInto(hash, border) {
    if (border) {
      hash = (hash * 33) ^ hashString(border.color);
      hash = (hash * 33) ^ ((border.opacity * 100) | 0);
      hash = (hash * 33) ^ ((border.size * 100) | 0);
    } else {
      hash = (hash * 33) ^ 0x3c3c;
    }
    return hash;
  }

  function fingerprintShadowInto(hash, shadow) {
    if (shadow) {
      hash = (hash * 33) ^ hashString(shadow.color);
      hash = (hash * 33) ^ ((shadow.opacity * 100) | 0);
      hash = (hash * 33) ^ ((shadow.blur * 100) | 0);
      hash = (hash * 33) ^ ((shadow.offsetX * 100) | 0);
      hash = (hash * 33) ^ ((shadow.offsetY * 100) | 0);
    } else {
      hash = (hash * 33) ^ 0x5a5a;
    }
    return hash;
  }

  function fingerprintGradientInto(hash, gradient) {
    if (gradient) {
      hash = (hash * 33) ^ ((gradient.angle * 100) | 0);
      hash = (hash * 33) ^ hashString(gradient.type || gradientTypeLinear);
      for (let c = 0; c < gradient.colors.length; c++) {
        hash = (hash * 33) ^ hashString(gradient.colors[c]);
      }
    } else {
      hash = (hash * 33) ^ 0xa5a5;
    }
    return hash;
  }

  function fingerprintMaskOps(paintOps, docW, docH) {
    let hash = (docW * 2654435761) ^ (docH * 40503);
    hash = (hash * 33) ^ paintOps.length;
    for (let i = 0; i < paintOps.length; i++) {
      hash = (hash * 33) ^ i;
      hash = fingerprintMaskInto(hash, paintOps[i].mask);
    }
    return hash | 0;
  }

  function fingerprintMaskInto(hash, mask) {
    if (mask) {
      hash = (hash * 33) ^ hashString(mask.targetName);
      hash = (hash * 33) ^ hashString(mask.costumeName);
      hash = (hash * 33) ^ ((mask.coverage * 100) | 0);
      hash =
        (hash * 33) ^ (((mask.opacity != null ? mask.opacity : 100) * 100) | 0);
      hash = (hash * 33) ^ ((mask.blur * 100) | 0);
      hash = (hash * 33) ^ ((mask.x * 100) | 0);
      hash = (hash * 33) ^ ((mask.y * 100) | 0);
      hash = (hash * 33) ^ (((mask.zoom != null ? mask.zoom : 100) * 100) | 0);
      hash =
        (hash * 33) ^ (((mask.rotation != null ? mask.rotation : 0) * 100) | 0);
      hash = (hash * 33) ^ (mask.seamless === false ? 0 : 1);
    } else {
      hash = (hash * 33) ^ 0x5a5a;
    }
    return hash;
  }

  function hashString(str) {
    if (!str) return 0;
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    }
    return h;
  }

  const pendingRenderTargets = new Set();

  const charAnimations = new Map();
  const charAnimationsByTarget = new Map();
  let animationTickerInstalled = false;
  let charAnimTokenSeq = 1;
  let charAnimationsPausedAt = null;

  function addCharAnimation(targetId, key, anim) {
    if (charAnimationsPausedAt !== null)
      anim.startTime = charAnimationsPausedAt;
    charAnimations.set(key, anim);
    let set = charAnimationsByTarget.get(targetId);
    if (!set) {
      set = new Set();
      charAnimationsByTarget.set(targetId, set);
    }
    set.add(key);
  }

  function deleteCharAnimation(targetId, key) {
    if (!charAnimations.delete(key)) return false;
    const set = charAnimationsByTarget.get(targetId);
    if (set) {
      set.delete(key);
      if (!set.size) charAnimationsByTarget.delete(targetId);
    }
    if (!charAnimations.size) releaseAnimationTicker();
    return true;
  }

  function clearCharAnimationsForTarget(targetId) {
    const set = charAnimationsByTarget.get(targetId);
    if (!set || !set.size) return;
    for (const key of set) charAnimations.delete(key);
    charAnimationsByTarget.delete(targetId);
    if (!charAnimations.size) releaseAnimationTicker();
  }

  function clearCharAnimationsForTargetIndex(targetId, idx) {
    const set = charAnimationsByTarget.get(targetId);
    if (!set || !set.size) return;
    const prefix = targetId + "\u0001" + idx + "\u0001";
    for (const key of Array.from(set)) {
      if (key.startsWith(prefix)) {
        charAnimations.delete(key);
        set.delete(key);
      }
    }
    if (!set.size) charAnimationsByTarget.delete(targetId);
    if (!charAnimations.size) releaseAnimationTicker();
  }

  function nowMs() {
    return typeof performance !== "undefined" && performance.now
      ? performance.now()
      : Date.now();
  }

  const linear = (x) => x;
  const sine = (x, dir) => {
    switch (dir) {
      case "in":
        return 1 - Math.cos((x * Math.PI) / 2);
      case "out":
        return Math.sin((x * Math.PI) / 2);
      case "in out":
        return -(Math.cos(Math.PI * x) - 1) / 2;
      default:
        return 0;
    }
  };
  const quad = (x, dir) => {
    switch (dir) {
      case "in":
        return x * x;
      case "out":
        return 1 - (1 - x) * (1 - x);
      case "in out":
        return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
      default:
        return 0;
    }
  };
  const cubic = (x, dir) => {
    switch (dir) {
      case "in":
        return x * x * x;
      case "out":
        return 1 - Math.pow(1 - x, 3);
      case "in out":
        return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
      default:
        return 0;
    }
  };
  const quart = (x, dir) => {
    switch (dir) {
      case "in":
        return x * x * x * x;
      case "out":
        return 1 - Math.pow(1 - x, 4);
      case "in out":
        return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
      default:
        return 0;
    }
  };
  const quint = (x, dir) => {
    switch (dir) {
      case "in":
        return x * x * x * x * x;
      case "out":
        return 1 - Math.pow(1 - x, 5);
      case "in out":
        return x < 0.5
          ? 16 * x * x * x * x * x
          : 1 - Math.pow(-2 * x + 2, 5) / 2;
      default:
        return 0;
    }
  };
  const expo = (x, dir) => {
    switch (dir) {
      case "in":
        return x === 0 ? 0 : Math.pow(2, 10 * x - 10);
      case "out":
        return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
      case "in out":
        return x === 0
          ? 0
          : x === 1
            ? 1
            : x < 0.5
              ? Math.pow(2, 20 * x - 10) / 2
              : (2 - Math.pow(2, -20 * x + 10)) / 2;
      default:
        return 0;
    }
  };
  const circ = (x, dir) => {
    switch (dir) {
      case "in":
        return 1 - Math.sqrt(1 - Math.pow(x, 2));
      case "out":
        return Math.sqrt(1 - Math.pow(x - 1, 2));
      case "in out":
        return x < 0.5
          ? (1 - Math.sqrt(1 - Math.pow(2 * x, 2))) / 2
          : (Math.sqrt(1 - Math.pow(-2 * x + 2, 2)) + 1) / 2;
      default:
        return 0;
    }
  };
  const back = (x, dir) => {
    const c1 = 1.70158;
    const c2 = c1 * 1.525;
    const c3 = c1 + 1;
    switch (dir) {
      case "in":
        return c3 * x * x * x - c1 * x * x;
      case "out":
        return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
      case "in out":
        return x < 0.5
          ? (Math.pow(2 * x, 2) * ((c2 + 1) * 2 * x - c2)) / 2
          : (Math.pow(2 * x - 2, 2) * ((c2 + 1) * (x * 2 - 2) + c2) + 2) / 2;
      default:
        return 0;
    }
  };
  const elastic = (x, dir) => {
    const c4 = (2 * Math.PI) / 3;
    const c5 = (2 * Math.PI) / 4.5;
    switch (dir) {
      case "in":
        return x === 0
          ? 0
          : x === 1
            ? 1
            : -Math.pow(2, 10 * x - 10) * Math.sin((x * 10 - 10.75) * c4);
      case "out":
        return x === 0
          ? 0
          : x === 1
            ? 1
            : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
      case "in out":
        return x === 0
          ? 0
          : x === 1
            ? 1
            : x < 0.5
              ? -(Math.pow(2, 20 * x - 10) * Math.sin((20 * x - 11.125) * c5)) /
                2
              : (Math.pow(2, -20 * x + 10) * Math.sin((20 * x - 11.125) * c5)) /
                  2 +
                1;
      default:
        return 0;
    }
  };
  const bounce = (x, dir) => {
    switch (dir) {
      case "in":
        return 1 - bounce(1 - x, "out");
      case "out": {
        const n1 = 7.5625,
          d1 = 2.75;
        if (x < 1 / d1) return n1 * x * x;
        else if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
        else if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
        return n1 * (x -= 2.625 / d1) * x + 0.984375;
      }
      case "in out":
        return x < 0.5
          ? (1 - bounce(1 - 2 * x, "out")) / 2
          : (1 + bounce(2 * x - 1, "out")) / 2;
      default:
        return 0;
    }
  };
  const EasingMethods = {
    linear,
    sine,
    quad,
    cubic,
    quart,
    quint,
    expo,
    circ,
    back,
    elastic,
    bounce,
  };

  function applyEasing(name, dir, x) {
    const fn = EasingMethods[name] || linear;
    if (fn === linear) return linear(x);
    let normalizedDir = dir;
    if (dir !== "in" && dir !== "out" && dir !== "in out") {
      const d = Scratch.Cast.toString(dir || "out")
        .toLowerCase()
        .trim();
      normalizedDir = d === "in" || d === "out" || d === "in out" ? d : "out";
    }
    const res = fn(x, normalizedDir);
    return Number.isFinite(res) ? res : x;
  }

  let animationFrameId = null;

  function ensureAnimationTicker() {
    if (
      animationFrameId !== null ||
      !charAnimations.size ||
      charAnimationsPausedAt !== null
    )
      return;
    animationFrameId = requestAnimationFrame(stepCharAnimations);
  }

  function releaseAnimationTicker() {
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
  }

  let lastDrawAt = 0;
  const drawActiveWindowMs = 250;

  function drawsAreActive() {
    return (
      preDrawFlushActive && performance.now() - lastDrawAt < drawActiveWindowMs
    );
  }

  function stepCharAnimations() {
    animationFrameId = null;
    if (!charAnimations.size || charAnimationsPausedAt !== null) return;
    if (!drawsAreActive()) computeCharAnimationsFrame(true);
    if (charAnimations.size && animationFrameId === null) {
      animationFrameId = requestAnimationFrame(stepCharAnimations);
    }
  }

  function computeCharAnimationsFrame(flushNow) {
    if (!charAnimations.size || charAnimationsPausedAt !== null) return;
    const t = nowMs();
    const dirtyStates = new Map();
    const finishedTargets = [];
    for (const [key, anim] of charAnimations) {
      const target = anim.target;
      let state = dirtyStates.get(target);
      if (!state) {
        state = getState(target);
        dirtyStates.set(target, state);
      }
      const o = getCharOverride(state, anim.index);
      const elapsed = t - anim.startTime;
      const rawProgress =
        anim.duration > 0 ? Math.min(1, elapsed / anim.duration) : 1;
      const progress = applyEasing(anim.easing, anim.direction, rawProgress);
      o[anim.property] = anim.from + (anim.to - anim.from) * progress;
      state.animationDirtyIndices.add(anim.index);
      if (rawProgress >= 1) {
        o[anim.property] = anim.to;
        deleteCharAnimation(target.id, key);
        finishedTargets.push(target);
      }
    }
    for (const [target, state] of dirtyStates) {
      if (
        state.animationDirtyIndices.size &&
        state.animationDirtyVersion !== state.charTransformsVersion
      ) {
        state.animationDirtyIndices.clear();
      }
      if (!state.animationDirtyIndices.size)
        state.animationDirtyBaseVersion = state.charTransformsVersion;
      state.charTransformsVersion++;
      state.animationDirtyVersion = state.charTransformsVersion;
      state.paintDirty = true;
      if (state.visible) scheduleRender(target);
    }
    if (flushNow) flushPendingRenders();
    for (const target of finishedTargets) {
      startCharAnimationFinishedHat(target);
    }
    if (!charAnimations.size) releaseAnimationTicker();
  }

  let renderFlushLoopRunning = false;

  function renderFlushLoop() {
    if (!drawsAreActive()) flushPendingRenders();
    if (pendingRenderTargets.size) {
      requestAnimationFrame(renderFlushLoop);
    } else {
      renderFlushLoopRunning = false;
    }
  }

  function ensureRenderFlushTicker() {
    if (renderFlushLoopRunning) return;
    renderFlushLoopRunning = true;
    requestAnimationFrame(renderFlushLoop);
  }

  function requestRenderFlush() {
    ensureRenderFlushTicker();
  }

  let preDrawFlushActive = false;

  function ensurePreDrawHook() {
    if (!renderer || typeof renderer.draw !== "function") return false;
    if (!renderer.draw.irisTextWrapped) {
      const originalDraw = renderer.draw;
      const wrappedDraw = function () {
        const hook = renderer.irisTextPreDraw;
        if (hook) {
          try {
            hook();
          } catch (e) {
            console.error("[Iris Text]", e);
          }
        }
        return originalDraw.apply(this, arguments);
      };
      wrappedDraw.irisTextWrapped = true;
      renderer.draw = wrappedDraw;
    }
    renderer.irisTextPreDraw = preDrawUpdate;
    preDrawFlushActive = true;
    return true;
  }

  function scheduleRender(target) {
    if (!preDrawFlushActive) ensurePreDrawHook();
    pendingRenderTargets.add(target);
    requestRenderFlush();
  }

  const cullEmpty = { empty: true };
  const cullMarginMin = 48;
  const cullMarginFactor = 0.35;
  const cullShapeEffects = [
    "horizontal_shear",
    "vertical_shear",
    "repeat_x",
    "repeat_y",
  ];
  let cullEmptyCanvas = null;

  function getStageBounds() {
    const left = renderer ? renderer._xLeft : NaN;
    const right = renderer ? renderer._xRight : NaN;
    const bottom = renderer ? renderer._yBottom : NaN;
    const top = renderer ? renderer._yTop : NaN;
    if (
      Number.isFinite(left) &&
      Number.isFinite(right) &&
      Number.isFinite(bottom) &&
      Number.isFinite(top) &&
      right > left &&
      top > bottom
    ) {
      return { left, right, bottom, top };
    }
    const width = runtime.stageWidth;
    const height = runtime.stageHeight;
    return {
      left: -width / 2,
      right: width / 2,
      bottom: -height / 2,
      top: height / 2,
    };
  }

  function getDrawableTransform(target) {
    if (
      !renderer ||
      !renderer._allDrawables ||
      target.drawableID === undefined ||
      target.drawableID === null
    )
      return null;
    const drawable = renderer._allDrawables[target.drawableID];
    if (
      !drawable ||
      !drawable._position ||
      !drawable._scale ||
      !Number.isFinite(drawable._direction)
    )
      return null;
    return {
      x: drawable._position[0],
      y: drawable._position[1],
      direction: drawable._direction,
      scaleX: drawable._scale[0],
      scaleY: drawable._scale[1],
      visible: drawable._visible !== false,
    };
  }

  function hasShapeChangingEffects(target) {
    const effects = target.effects;
    if (!effects) return false;
    for (let i = 0; i < cullShapeEffects.length; i++) {
      if (effects[cullShapeEffects[i]]) return true;
    }
    return false;
  }

  function computeNeededDocRegion(target, anchorX, anchorY) {
    const transform = getDrawableTransform(target);
    if (!transform || hasShapeChangingEffects(target)) return null;
    const scaleX = transform.scaleX / 100;
    const scaleY = transform.scaleY / 100;
    if (
      !Number.isFinite(scaleX) ||
      !Number.isFinite(scaleY) ||
      !Number.isFinite(transform.x) ||
      !Number.isFinite(transform.y)
    )
      return null;
    if (Math.abs(scaleX) < 1e-9 || Math.abs(scaleY) < 1e-9) return cullEmpty;
    const stage = getStageBounds();
    const angle = -(((90 - transform.direction) * Math.PI) / 180);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let corner = 0; corner < 4; corner++) {
      const dx = (corner & 1 ? stage.right : stage.left) - transform.x;
      const dy = (corner & 2 ? stage.top : stage.bottom) - transform.y;
      const px = anchorX + (dx * cos - dy * sin) / scaleX;
      const py = anchorY - (dx * sin + dy * cos) / scaleY;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    if (
      !Number.isFinite(minX) ||
      !Number.isFinite(maxX) ||
      !Number.isFinite(minY) ||
      !Number.isFinite(maxY)
    )
      return null;
    return {
      x0: minX,
      y0: minY,
      x1: maxX,
      y1: maxY,
      visible: transform.visible,
    };
  }

  function shadowReach(settings) {
    if (!settings) return 0;
    const blur = Math.max(0, Scratch.Cast.toNumber(settings.blur));
    const offsetX = Scratch.Cast.toNumber(settings.offsetX);
    const offsetY = Scratch.Cast.toNumber(settings.offsetY);
    return blur * 3 + Math.hypot(offsetX, offsetY) + 2;
  }

  function borderReach(settings) {
    if (!settings) return 0;
    return Math.max(0, Scratch.Cast.toNumber(settings.size)) + 2;
  }

  function computeCull(target, state, docW, docH, anchorX, anchorY) {
    const needed = computeNeededDocRegion(target, anchorX, anchorY);
    if (needed === null) return { unknown: true, anchorX, anchorY, docW, docH };
    const region = {
      empty: false,
      x0: 0,
      y0: 0,
      x1: docW,
      y1: docH,
      docW,
      docH,
      anchorX,
      anchorY,
      globalShadowReach: state.textShadow.enabled
        ? shadowReach(state.textShadow)
        : 0,
      globalBorderReach: state.textBorder.enabled
        ? borderReach(state.textBorder)
        : 0,
    };
    if (
      needed === cullEmpty ||
      needed.x1 < 0 ||
      needed.x0 > docW ||
      needed.y1 < 0 ||
      needed.y0 > docH
    ) {
      region.empty = true;
      region.x1 = 0;
      region.y1 = 0;
      return region;
    }
    const margin = Math.max(
      cullMarginMin,
      cullMarginFactor * Math.max(needed.x1 - needed.x0, needed.y1 - needed.y0)
    );
    region.x0 = Math.max(0, Math.floor(needed.x0 - margin));
    region.y0 = Math.max(0, Math.floor(needed.y0 - margin));
    region.x1 = Math.min(docW, Math.ceil(needed.x1 + margin));
    region.y1 = Math.min(docH, Math.ceil(needed.y1 + margin));
    if (
      region.x0 <= 0 &&
      region.y0 <= 0 &&
      region.x1 >= docW &&
      region.y1 >= docH
    )
      return null;
    return region;
  }

  function opMayBeVisible(op, cull) {
    const size = op.font["font-size"];
    const scale = op.scale != null ? Math.abs(op.scale) : 1;
    let reach =
      Math.max(size * 1.3, Math.abs(op.width || 0)) * Math.max(1, scale);
    reach += op.shadow ? shadowReach(op.shadow) : cull.globalShadowReach;
    reach +=
      op.border && Scratch.Cast.toNumber(op.border.size) > 0
        ? borderReach(op.border)
        : cull.globalBorderReach;
    if (op.blur > 0) reach += (op.blur / 100) * size * 2.5;
    return (
      op.x + reach >= cull.x0 &&
      op.x - reach <= cull.x1 &&
      op.y + reach >= cull.y0 &&
      op.y - reach <= cull.y1
    );
  }

  function computeCullBounds(
    state,
    paintOps,
    cull,
    docW,
    docH,
    textWidth,
    textHeight,
    textBoxOffsetX,
    originX,
    originY
  ) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    const backgroundBorderSize = state.textBackground.enabled
      ? Math.max(0, Scratch.Cast.toNumber(state.textBackgroundBorder.size))
      : 0;
    if (state.textBackground.enabled) {
      const padding = Math.max(
        0,
        Scratch.Cast.toNumber(state.textBackground.padding)
      );
      const halfWidth = textWidth / 2 + padding + backgroundBorderSize;
      const halfHeight = textHeight / 2 + padding + backgroundBorderSize;
      minX = originX + textBoxOffsetX - halfWidth;
      maxX = originX + textBoxOffsetX + halfWidth;
      minY = originY - halfHeight;
      maxY = originY + halfHeight;
    }

    for (let i = 0; i < paintOps.length; i++) {
      const op = paintOps[i];
      if (op.text === "\u00A0" || op.text === "") continue;
      const shape = getGlyphShapeForFontStyle(op.text, op.font);
      if (!shape) continue;

      const dimensionScaleX = op.dimensionScaleX || 1;
      const dimensionScaleY = op.dimensionScaleY || 1;
      const quadScale = op.scale == null ? 1 : op.scale;
      const width = shape.canvas.width / destScale;
      const height = shape.canvas.height / destScale;
      const pivotX = width / 2;
      const pivotY = height / 2;
      const drawX =
        op.x - (shape.baselineOriginXEm + shape.advance / 2) * dimensionScaleX;
      const drawY =
        op.y +
        (shape.fontAscentEm - shape.fontDescentEm) / 2 -
        shape.baselineOriginYEm * dimensionScaleY;
      const rotation = (-(op.rotation || 0) * Math.PI) / 180;
      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);

      const shadowExtent = op.shadow
        ? shadowReach(op.shadow)
        : cull.globalShadowReach;
      const borderExtent =
        op.border && Scratch.Cast.toNumber(op.border.size) > 0
          ? borderReach(op.border)
          : cull.globalBorderReach;
      let reach = Math.max(shadowExtent, borderExtent);
      if (op.blur > 0) reach += (op.blur / 100) * op.font["font-size"] * 2.5;
      reach *= Math.max(
        1,
        Math.abs(quadScale),
        dimensionScaleX,
        dimensionScaleY
      );

      for (let corner = 0; corner < 4; corner++) {
        const relX = (corner & 1 ? width * dimensionScaleX : 0) - pivotX;
        const relY = (corner & 2 ? height * dimensionScaleY : 0) - pivotY;
        const x = drawX + pivotX + (relX * cos - relY * sin) * quadScale;
        const y = drawY + pivotY + (relX * sin + relY * cos) * quadScale;
        if (x - reach < minX) minX = x - reach;
        if (x + reach > maxX) maxX = x + reach;
        if (y - reach < minY) minY = y - reach;
        if (y + reach > maxY) maxY = y + reach;
      }
    }

    const x0 = Math.max(0, minX);
    const y0 = Math.max(0, minY);
    const x1 = Math.min(docW, maxX);
    const y1 = Math.min(docH, maxY);
    if (x1 > x0 && y1 > y0) {
      return { x0, y0, x1, y1, anchorX: cull.anchorX, anchorY: cull.anchorY };
    }
    return {
      x0: 0,
      y0: 0,
      x1: docW,
      y1: docH,
      anchorX: cull.anchorX,
      anchorY: cull.anchorY,
    };
  }

  function cullNeedsRerender(target, state) {
    const rendered = state.cullRegion;
    if (!rendered) return false;
    const needed = computeNeededDocRegion(
      target,
      rendered.anchorX,
      rendered.anchorY
    );
    if (rendered.unknown) return needed !== null;
    if (needed === null) return true;
    if (needed === cullEmpty || !needed.visible) return false;
    const x0 = Math.max(0, needed.x0);
    const y0 = Math.max(0, needed.y0);
    const x1 = Math.min(rendered.docW, needed.x1);
    const y1 = Math.min(rendered.docH, needed.y1);
    if (x1 < x0 || y1 < y0) return false;
    if (rendered.empty) return true;
    return (
      x0 < rendered.x0 - 0.5 ||
      y0 < rendered.y0 - 0.5 ||
      x1 > rendered.x1 + 0.5 ||
      y1 > rendered.y1 + 0.5
    );
  }

  function refreshCulledTargets() {
    const targets = runtime.targets;
    if (!targets) return;
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      if (typeof target.getCustomState !== "function") continue;
      const state = target.getCustomState(stateKey);
      if (
        !state ||
        !state.cullOffscreen ||
        !state.visible ||
        state.skinId === null ||
        !state.cullRegion
      )
        continue;
      if (
        state.renderInFlight ||
        glyphWorker.waiters.has(target) ||
        pendingRenderTargets.has(target)
      )
        continue;
      if (!cullNeedsRerender(target, state)) continue;
      state.paintFingerprint = null;
      state.paintDirty = true;
      renderTarget(target);
    }
  }

  function maskStageTransformChanged(target, state) {
    const previous = state.maskStageTransform;
    if (!previous) return false;
    const current = getDrawableTransform(target);
    if (!current) return false;
    return (
      previous.x !== current.x ||
      previous.y !== current.y ||
      previous.direction !== current.direction ||
      previous.scaleX !== current.scaleX ||
      previous.scaleY !== current.scaleY
    );
  }

  function refreshStageMappedMaskTargets() {
    const targets = runtime.targets;
    if (!targets) return;
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      if (typeof target.getCustomState !== "function") continue;
      const state = target.getCustomState(stateKey);
      if (
        !state ||
        !state.visible ||
        state.skinId === null ||
        !state.maskStageTransform
      )
        continue;
      if (
        state.renderInFlight ||
        glyphWorker.waiters.has(target) ||
        pendingRenderTargets.has(target)
      )
        continue;
      if (!maskStageTransformChanged(target, state)) continue;
      state.paintFingerprint = null;
      state.paintDirty = true;
      renderTarget(target);
    }
  }

  function repairSkinBindings() {
    const targets = runtime.targets;
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      const state = target.getCustomState(stateKey);
      if (!state || !state.visible || state.skinId === null) continue;
      const drawable = renderer._allDrawables[target.drawableID];
      if (!drawable) continue;
      const skin = renderer._allSkins[state.skinId];
      if (!skin) {
        state.skinId = null;
        state.paintFingerprint = null;
        state.paintDirty = true;
        scheduleRender(target);
        continue;
      }
      if (drawable.skin === skin) continue;
      renderer.updateDrawableSkinId(target.drawableID, state.skinId);
      if (skin.irisVirtualHull)
        drawable.setConvexHullPoints(cloneHull(skin.irisVirtualHull));
      runtime.requestRedraw();
    }
  }

  function preDrawUpdate() {
    lastDrawAt = performance.now();
    refreshNativeResolutionTargets();
    if (charAnimations.size) computeCharAnimationsFrame(false);
    repairSkinBindings();
    flushPendingRenders();
    refreshCulledTargets();
    refreshStageMappedMaskTargets();
  }

  function getEmptyCullCanvas() {
    if (!cullEmptyCanvas) {
      cullEmptyCanvas = document.createElement("canvas");
      cullEmptyCanvas.width = 1;
      cullEmptyCanvas.height = 1;
    }
    return cullEmptyCanvas;
  }

  function flushPendingRenders() {
    if (!pendingRenderTargets.size) return;
    const renderTargets = Array.from(pendingRenderTargets);
    pendingRenderTargets.clear();
    for (const target of renderTargets) {
      const state = getState(target);
      if (state.visible) renderTarget(target);
    }
  }

  function flushRenderIfDirty(target) {
    if (!pendingRenderTargets.has(target)) return Promise.resolve();
    pendingRenderTargets.delete(target);
    const state = getState(target);
    const promise = state.visible ? renderTarget(target) : Promise.resolve();
    if (pendingRenderTargets.size) requestRenderFlush();
    return promise || Promise.resolve();
  }

  function scheduleTextRender(target) {
    const state = getState(target);
    if (!state.visible) {
      pendingRenderTargets.delete(target);
      return;
    }
    if (preDrawFlushActive || ensurePreDrawHook()) {
      scheduleRender(target);
      return;
    }
    pendingRenderTargets.delete(target);
    renderTarget(target);
  }

  function schedulePaint(target, state) {
    state.paintDirty = true;
    state.paintFingerprint = null;
    if (state.visible) scheduleRender(target);
  }

  function getLayoutKey(state) {
    return getShapeKey(state);
  }

  function getPaintOpsGeometryKey(state, layoutKey) {
    return layoutKey + "\u0004" + state.align;
  }

  function getPaintOpsKey(state, layoutKey) {
    return (
      getPaintOpsGeometryKey(state, layoutKey) +
      "\u0004" +
      state.charMasksVersion +
      "\u0004" +
      state.charTransformsVersion
    );
  }

  const emptyOverride = {
    x: 0,
    y: 0,
    rotation: 0,
    opacity: 1,
    scale: 1,
    color: null,
  };

  function addTagIndex(charsByTag, index, tags) {
    if (!tags || !tags.length) return;
    for (let t = 0; t < tags.length; t++) {
      const tag = tags[t];
      let list = charsByTag.get(tag);
      if (!list) {
        list = [];
        charsByTag.set(tag, list);
      }
      list.push(index);
    }
  }

  const emptyPerspectiveGeometry = {
    maxShiftX: 0,
    maxShiftY: 0,
    maxCharacterExtent: 0,
    perspectives: [],
  };

  function applyPerspectiveSpacing(
    lineRuns,
    lineWidths,
    lineTextWidths,
    lineBounds,
    align,
    state
  ) {
    let maxWidth = 0;
    const spansByPerspective = new Map();
    for (let lineIndex = 0; lineIndex < lineRuns.length; lineIndex++) {
      const runs = lineRuns[lineIndex];
      const lineWidth = lineWidths[lineIndex];
      const lineOffset =
        align === "right"
          ? -lineWidth
          : align === "center"
            ? -lineWidth / 2
            : 0;
      for (const run of runs) {
        for (let i = 0; i < run.chars.length; i++) {
          const rc = run.chars[i];
          const position = run.positions[i];
          const localStartX = run.runStartX + position.shapedX;
          const localEndX =
            localStartX + position.advance + (rc._trailingCollapse || 0);
          for (const perspective of rc.perspectives || []) {
            let span = spansByPerspective.get(perspective);
            if (!span) {
              span = {
                perspective,
                minX: Infinity,
                maxX: -Infinity,
                lines: new Map(),
              };
              spansByPerspective.set(perspective, span);
            }
            const startX = lineOffset + localStartX;
            const endX = lineOffset + localEndX;
            let lineSpan = span.lines.get(lineIndex);
            if (!lineSpan) {
              lineSpan = {
                startX: localStartX,
                endX: localEndX,
                lineOffset,
                inkMinX: Infinity,
                inkMaxX: -Infinity,
                height: rc.size || 0,
              };
              span.lines.set(lineIndex, lineSpan);
            } else {
              lineSpan.startX = Math.min(lineSpan.startX, localStartX);
              lineSpan.endX = Math.max(lineSpan.endX, localEndX);
              lineSpan.height = Math.max(lineSpan.height, rc.size || 0);
            }
            if (rc.char !== " " && rc.char !== "\u00A0") {
              const shape = getGlyphShapeForFontStyle(rc.char, run.fontStyle);
              const shapeStartX =
                localStartX +
                (position.advance - shape.advance) / 2 -
                shape.baselineOriginXEm;
              const shapeEndX = shapeStartX + shape.canvas.width / destScale;
              const shadow =
                rc.shadow ||
                (state.textShadow.enabled ? state.textShadow : null);
              const border =
                rc.border ||
                (state.textBorder.enabled ? state.textBorder : null);
              const padding = Math.max(
                ((rc.blur || 0) / 100) * (rc.size || 0) * 0.5,
                shadow
                  ? Math.max(0, shadow.blur) +
                      Math.max(
                        Math.abs(shadow.offsetX),
                        Math.abs(shadow.offsetY)
                      )
                  : 0,
                border ? Math.max(0, border.size) : 0
              );
              const paddedStartX = lineOffset + shapeStartX - padding;
              const paddedEndX = lineOffset + shapeEndX + padding;
              lineSpan.inkMinX = Math.min(lineSpan.inkMinX, paddedStartX);
              lineSpan.inkMaxX = Math.max(lineSpan.inkMaxX, paddedEndX);
              span.minX = Math.min(span.minX, paddedStartX);
              span.maxX = Math.max(span.maxX, paddedEndX);
            }
          }
        }
      }
    }
    const lineContractions = lineRuns.map(() => []);
    for (const span of spansByPerspective.values()) {
      const sourceWidth = span.maxX - span.minX;
      if (!(sourceWidth > 0)) continue;
      const depth = clampRange(span.perspective.scaleStrength, 0, 0.85);
      const projectX = (x) => {
        const localX = x - span.minX;
        return localX / (1 + (depth * localX) / sourceWidth);
      };
      for (const [lineIndex, lineSpan] of span.lines) {
        if (!Number.isFinite(lineSpan.inkMaxX)) continue;
        const projectedRightX = span.minX + projectX(lineSpan.inkMaxX);
        lineContractions[lineIndex].push({
          endX: lineSpan.endX,
          delta: lineSpan.lineOffset + lineSpan.endX - projectedRightX,
        });
      }
    }
    for (let lineIndex = 0; lineIndex < lineRuns.length; lineIndex++) {
      const contractions = lineContractions[lineIndex]
        .filter(
          (span) => Number.isFinite(span.delta) && Math.abs(span.delta) > 0.0001
        )
        .sort((a, b) => a.endX - b.endX);
      const runs = lineRuns[lineIndex];
      const shiftedWidth = (x) =>
        contractions.reduce(
          (sum, span) => sum + (span.endX <= x ? span.delta : 0),
          0
        );
      for (const run of runs) {
        const originalRunStart = run.runStartX;
        const runShift = shiftedWidth(originalRunStart);
        run.runStartX = originalRunStart - runShift;
        let runEnd = run.runStartX;
        for (let i = 0; i < run.positions.length; i++) {
          const position = run.positions[i];
          const originalX = originalRunStart + position.shapedX;
          const charShift = shiftedWidth(originalX);
          position.shapedX -= charShift - runShift;
          runEnd = Math.max(
            runEnd,
            run.runStartX + position.shapedX + position.advance
          );
        }
        run.runWidth = Math.max(0, runEnd - run.runStartX);
      }
      lineWidths[lineIndex] = Math.max(
        0,
        lineWidths[lineIndex] -
          contractions.reduce((sum, span) => sum + span.delta, 0)
      );
      lineTextWidths[lineIndex] = lineWidths[lineIndex];
      if (lineBounds[lineIndex].minX === 0)
        lineBounds[lineIndex].maxX = lineWidths[lineIndex];
      maxWidth = Math.max(maxWidth, lineWidths[lineIndex]);
    }
    return maxWidth;
  }

  function buildPerspectiveGeometry(lineRuns) {
    const perspectives = new Set();
    let maxLineExtent = 0;
    let maxLineHeight = 0;
    for (let lineIndex = 0; lineIndex < lineRuns.length; lineIndex++) {
      let lineExtent = 0;
      for (const run of lineRuns[lineIndex]) {
        for (const position of run.positions) lineExtent += position.advance;
        for (let i = 0; i < run.chars.length; i++) {
          const rc = run.chars[i];
          maxLineHeight = Math.max(maxLineHeight, rc.size || 0);
          if (!rc.perspectives || !rc.perspectives.length) continue;
          for (const perspective of rc.perspectives)
            perspectives.add(perspective);
        }
      }
      maxLineExtent = Math.max(maxLineExtent, lineExtent);
    }
    if (!perspectives.size) return emptyPerspectiveGeometry;
    const perspectiveList = Array.from(perspectives);
    const maxShiftX = perspectiveList.reduce(
      (max, item) => Math.max(max, Math.abs(item.x)),
      0
    );
    const maxShiftY = perspectiveList.reduce(
      (max, item) => Math.max(max, Math.abs(item.y)),
      0
    );
    const maxCharacterExtent = perspectiveList.some((item) => item.rotation)
      ? Math.max(maxLineExtent, maxLineHeight * lineRuns.length)
      : 0;
    return {
      maxShiftX,
      maxShiftY,
      maxCharacterExtent,
      perspectives: perspectiveList,
    };
  }

  function renderTarget(target) {
    const startTime = perfStart();
    const previousScale = destScale;
    const state = getState(target);
    destScale = resolutionScaleForState(state);
    try {
      return renderTargetNow(target);
    } finally {
      destScale = previousScale;
      perfEnd("render.total", startTime);
    }
  }

  function renderTargetNow(target) {
    const state = getState(target);
    if (!state.visible) return;
    if (state.renderInFlight) {
      state.renderQueued = true;
      return state.renderPromise || Promise.resolve();
    }

    const shapeKey = getShapeKey(state);
    const layoutKey = getLayoutKey(state);
    let layout = state.layout;
    if (
      state.shapeKey !== shapeKey ||
      state.layoutKey !== layoutKey ||
      !layout ||
      state.fontsPendingAtMeasure ||
      !layout.lineHasArrangement ||
      !layout.lineVerticalOffsets ||
      !layout.lineCenterBases ||
      !layout.lineBounds
    ) {
      const richChars = parseRichText(state.rawText, state.baseStyle);
      applyCharacterStyleOverrides(richChars, state.charStyleOverrides);
      const families = richChars.families;
      state.layoutFamilies = families;
      let fontsPending = false;
      for (const family of families) {
        if (!loadedDocumentFonts.has(family)) fontsPending = true;
        ensureDocumentFont(family);
      }
      ensureFontCoverage(richChars);
      const layoutStart = perfStart();
      const measured = measureRichText(glyphMeasureCtx, richChars, state);
      perfEnd("render.layout", layoutStart);
      layout = measured;
      state.shapeKey = shapeKey;
      state.layout = layout;
      state.fontsPendingAtMeasure = fontsPending;
    }
    state.layoutKey = layoutKey;
    if (!layout.perspectiveSpacingApplied) {
      let maxWidthAfterPerspective = applyPerspectiveSpacing(
        layout.lineRuns,
        layout.lineWidths,
        layout.lineTextWidths,
        layout.lineBounds,
        state.align,
        state
      );
      for (let li = 0; li < layout.lineWidths.length; li++) {
        if (!layout.lineHasArrangement || !layout.lineHasArrangement[li])
          continue;
        layout.lineWidths[li] = Math.max(
          layout.lineWidths[li],
          layout.lineBounds[li].maxX - layout.lineBounds[li].minX
        );
        maxWidthAfterPerspective = Math.max(
          maxWidthAfterPerspective,
          layout.lineWidths[li]
        );
      }
      layout.maxWidth = maxWidthAfterPerspective;
      layout.perspectiveSpacingApplied = true;
    }
    const {
      lines,
      lineWidths,
      lineTextWidths,
      lineBounds,
      lineHasArrangement,
      lineVerticalOffsets,
      lineCenterBases,
      lineSoftWrapped,
      lineVerticalOriginOffset,
      totalHeight,
      maxWidth,
      lineRuns,
      maxShadowExtent,
      maxBorderExtent,
      maxBlurExtent,
    } = layout;
    let perspectiveGeometry = layout.perspectiveGeometry;
    if (!perspectiveGeometry) {
      perspectiveGeometry = buildPerspectiveGeometry(lineRuns);
      layout.perspectiveGeometry = perspectiveGeometry;
    }

    const lineHeight = state.baseStyle.size * state.lineSpacing;

    const decorationPad = Math.max(
      0,
      Scratch.Cast.toNumber(state.textBackground.padding),
      Scratch.Cast.toNumber(state.textBackground.padding) +
        (state.textBackground.enabled
          ? Scratch.Cast.toNumber(state.textBackgroundBorder.size)
          : 0),
      Scratch.Cast.toNumber(state.textBorder.size),
      Scratch.Cast.toNumber(state.textShadow.blur) * 3 +
        Math.abs(Scratch.Cast.toNumber(state.textShadow.offsetX)),
      Scratch.Cast.toNumber(state.textShadow.blur) * 3 +
        Math.abs(Scratch.Cast.toNumber(state.textShadow.offsetY)),
      maxShadowExtent || 0,
      maxBorderExtent || 0
    );
    const basePad = Math.max(
      64,
      state.baseStyle.size * 2,
      decorationPad + state.baseStyle.size,
      decorationPad + (maxBlurExtent || 0) + 2
    );
    let padX = Math.max(
      basePad,
      basePad + (layout.arrangementExtentX || 0),
      perspectiveGeometry.maxShiftX +
        perspectiveGeometry.maxCharacterExtent +
        decorationPad
    );
    let padY = Math.max(
      basePad,
      basePad + (layout.arrangementExtentY || 0),
      perspectiveGeometry.maxShiftY +
        perspectiveGeometry.maxCharacterExtent +
        decorationPad
    );

    ensureTypingBox(state);
    let effectiveMaxWidth = Math.max(
      state.maxWidth && state.maxWidth > 0 ? state.maxWidth : maxWidth,
      maxWidth
    );
    let effectiveMaxHeight =
      state.maxHeight && state.maxHeight > 0 ? state.maxHeight : totalHeight;
    if (state.typingBoxWidth > effectiveMaxWidth)
      effectiveMaxWidth = state.typingBoxWidth;
    if (state.typingBoxHeight > effectiveMaxHeight)
      effectiveMaxHeight = state.typingBoxHeight;

    let minCharacterX = 0;
    let maxCharacterX = 0;
    let minCharacterY = 0;
    let maxCharacterY = 0;
    const characterGrace = Math.max(2, 2 / destScale);
    const charOverrides = state.charOverrides;
    for (let li = 0; li < lineRuns.length; li++) {
      const centerLineW =
        state.typingBoxLineWidths &&
        state.typingBoxLineWidths.length === lines.length
          ? state.typingBoxLineWidths[li]
          : lineTextWidths[li];
      const bounds = {
        minX: lineBounds[li].minX,
        maxX: Math.max(lineBounds[li].maxX, centerLineW),
      };
      const lineShift = getLineAlignmentShift(
        state.align,
        effectiveMaxWidth,
        bounds
      );
      const justifySpaceCount =
        state.align === "justify" &&
        lineSoftWrapped[li] &&
        effectiveMaxWidth > lineWidths[li]
          ? lines[li].filter((rc) => rc.char === " " && !rc._hang).length
          : 0;
      const justifyExtra =
        justifySpaceCount > 0
          ? (effectiveMaxWidth - lineWidths[li]) / justifySpaceCount
          : 0;
      const lineCenterY =
        -totalHeight / 2 +
        lineVerticalOriginOffset +
        lineCenterBases[li] +
        lineVerticalOffsets[li];
      let spacesBefore = 0;

      for (const run of lineRuns[li]) {
        for (let i = 0; i < run.chars.length; i++) {
          const rc = run.chars[i];
          const pos = run.positions[i];
          if (rc.char === " " || rc.char === "\u00A0" || rc.char === "\n") {
            if (rc.char === " ") spacesBefore++;
            continue;
          }
          const index = run.startIndex + i;
          const override = charOverrides[index] || emptyOverride;
          const scaleY = rc.dimensionScaleY || 1;
          const scaleX = rc.dimensionScaleX || 1;
          const shape = getGlyphShapeForFontStyle(rc.char, run.fontStyle);
          if (!shape) continue;
          const charCenterX = lineHasArrangement[li]
            ? lineShift +
              rc._flowCenterX +
              (rc.arrangementOffset ? 0 : spacesBefore * justifyExtra) +
              (override.x || 0)
            : lineShift +
              run.runStartX +
              pos.shapedX +
              pos.advance / 2 +
              spacesBefore * justifyExtra +
              (override.x || 0);
          const charCenterY =
            lineCenterY -
            (rc.arrangementOffset ? rc.arrangementOffset.y : 0) -
            (override.y || 0);
          const advanceCenterX = shape.baselineOriginXEm + shape.advance / 2;
          const baselineY = (shape.fontAscentEm - shape.fontDescentEm) / 2;
          const drawX = charCenterX - advanceCenterX * scaleX;
          const drawY =
            charCenterY + baselineY - shape.baselineOriginYEm * scaleY;
          const glyphWidth = shape.canvas.width / destScale;
          const glyphHeight = shape.canvas.height / destScale;
          const pivotX = glyphWidth / 2;
          const pivotY = glyphHeight / 2;
          const rotation = (-(override.rotation || 0) * Math.PI) / 180;
          const rotationCos = Math.cos(rotation);
          const rotationSin = Math.sin(rotation);
          const characterScale = override.scale == null ? 1 : override.scale;

          for (let corner = 0; corner < 4; corner++) {
            const relX = (corner & 1 ? glyphWidth * scaleX : 0) - pivotX;
            const relY = (corner & 2 ? glyphHeight * scaleY : 0) - pivotY;
            const x =
              drawX +
              pivotX +
              (relX * rotationCos - relY * rotationSin) * characterScale;
            const y =
              drawY +
              pivotY +
              (relX * rotationSin + relY * rotationCos) * characterScale;
            minCharacterX = Math.min(minCharacterX, x);
            maxCharacterX = Math.max(maxCharacterX, x);
            minCharacterY = Math.min(minCharacterY, y);
            maxCharacterY = Math.max(maxCharacterY, y);
          }
          if (rc.char === " ") spacesBefore++;
        }
      }
    }
    padX = Math.max(
      padX,
      -minCharacterX - effectiveMaxWidth / 2 + characterGrace,
      maxCharacterX - effectiveMaxWidth / 2 + characterGrace
    );
    padY = Math.max(
      padY,
      -minCharacterY - effectiveMaxHeight / 2 + characterGrace,
      maxCharacterY - effectiveMaxHeight / 2 + characterGrace
    );
    const isAnchored = state.verticalAnchor !== "center";
    if (state.textBackground.enabled) {
      const backgroundReach =
        Math.max(0, Scratch.Cast.toNumber(state.textBackground.padding)) +
        Math.max(0, Scratch.Cast.toNumber(state.textBackgroundBorder.size)) +
        2;
      const heightOverflow = Math.max(0, totalHeight - effectiveMaxHeight);
      padY = Math.max(
        padY,
        backgroundReach +
          (isAnchored ? heightOverflow : heightOverflow / 2)
      );
    }

    const docW = Math.ceil(effectiveMaxWidth + padX * 2);
    const docH = Math.ceil(
      (isAnchored
        ? Math.max(effectiveMaxHeight, totalHeight)
        : effectiveMaxHeight) +
        padY * 2
    );

    const originX = docW / 2;
    const originY = isAnchored ? padY + totalHeight / 2 : docH / 2;
    const anchorY = isAnchored
      ? padY + getVerticalAnchorOffset(state, layout, lineHeight)
      : originY;

    let textBoxOffsetX = 0;
    let textBoxWidth = maxWidth;
    if (lineWidths.length > 0) {
      const typingBoxLineWidths = state.typingBoxLineWidths;
      const isFinalTypingLine =
        !!typingBoxLineWidths && typingBoxLineWidths.length === lines.length;
      let textBoxMinX = Infinity;
      let textBoxMaxX = -Infinity;
      for (let li = 0; li < lineWidths.length; li++) {
        const centerLineW = isFinalTypingLine
          ? typingBoxLineWidths[li]
          : lineTextWidths[li];
        const bounds = {
          minX: lineBounds[li].minX,
          maxX: Math.max(lineBounds[li].maxX, centerLineW),
        };
        const lineShift = getLineAlignmentShift(
          state.align,
          effectiveMaxWidth,
          bounds
        );
        textBoxMinX = Math.min(textBoxMinX, lineShift + bounds.minX);
        textBoxMaxX = Math.max(textBoxMaxX, lineShift + bounds.maxX);
      }
      textBoxOffsetX = (textBoxMinX + textBoxMaxX) / 2;
      textBoxWidth = textBoxMaxX - textBoxMinX;
    }

    const geometryKey =
      getPaintOpsGeometryKey(state, layoutKey) +
      "\u0004" +
      docW +
      "\u0004" +
      docH +
      "\u0004" +
      anchorY;
    const paintOpsKey =
      geometryKey +
      "\u0004" +
      state.charMasksVersion +
      "\u0004" +
      state.charTransformsVersion;
    let paintOps = state.paintOps;
    let charBoxes = state.charBoxes;

    const geometryUnchanged =
      state.paintOpsGeometryKey === geometryKey &&
      state.paintOpsLayout === layout &&
      !!paintOps;
    let transformsUnchanged =
      state.paintOpsTransformsVersion === state.charTransformsVersion;
    let transformsUpdatedInPlace = false;

    if (
      geometryUnchanged &&
      !transformsUnchanged &&
      state.animationDirtyVersion === state.charTransformsVersion &&
      state.animationDirtyBaseVersion === state.paintOpsTransformsVersion &&
      state.paintOpsMasksVersion === state.charMasksVersion &&
      state.animationDirtyIndices.size &&
      state.paintOpsByCharIndex
    ) {
      for (const index of state.animationDirtyIndices) {
        const op = state.paintOpsByCharIndex[index];
        if (!op) continue;
        const override = state.charOverrides[index] || emptyOverride;
        op.x = op.baseX + (override.x || 0);
        op.y = op.baseY - (override.y || 0);
        op.rotation = override.rotation || 0;
        op.opacity = override.opacity == null ? 1 : override.opacity;
        op.scale = override.scale == null ? 1 : override.scale;
        const box = charBoxes[index];
        if (box) {
          box.x = op.x - originX;
          box.y = anchorY - op.y;
        }
      }
      state.animationDirtyIndices.clear();
      state.paintOpsTransformsVersion = state.charTransformsVersion;
      state.paintOpsKey = paintOpsKey;
      transformsUnchanged = true;
      transformsUpdatedInPlace = true;
    }

    if (
      !transformsUpdatedInPlace &&
      geometryUnchanged &&
      transformsUnchanged &&
      state.paintOpsKey !== paintOpsKey
    ) {
      for (let i = 0; i < paintOps.length; i++) {
        const op = paintOps[i];
        op.mask = state.charMasks[op.charIndex] || null;
      }
      state.paintOpsKey = paintOpsKey;
      state.paintOpsMasksVersion = state.charMasksVersion;

      const fingerprint = fingerprintMaskOps(paintOps, docW, docH);
      if (fingerprint === state.paintFingerprint && state.skinId !== null) {
        state.paintDirty = false;
        return;
      }
      state.paintFingerprint = fingerprint;
    } else if (
      !transformsUpdatedInPlace &&
      (state.paintOpsKey !== paintOpsKey ||
        state.paintOpsLayout !== layout ||
        !paintOps)
    ) {
      if (state.charBoxesLayout !== layout) {
        charBoxes = [];
        state.charBoxesLayout = layout;
      }
      const charsByTag = layout.charsByTag;
      const prevPaintOps = paintOps;
      const opPool = state.paintOpPool || (state.paintOpPool = []);
      const paintOpsByCharIndex = [];
      if (prevPaintOps) {
        for (let i = prevPaintOps.length - 1; i >= 0; i--)
          opPool.push(prevPaintOps[i]);
      }
      paintOps = [];
      const letterSpacing = state.letterSpacing || 0;
      const typingBoxLineWidths = state.typingBoxLineWidths;
      const isFinalTypingLine =
        !!typingBoxLineWidths && typingBoxLineWidths.length === lines.length;
      const charOverrides = state.charOverrides;

      for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        const runs = lineRuns[li];
        const lineW = lineWidths[li];
        const centerLineW = isFinalTypingLine
          ? typingBoxLineWidths[li]
          : lineTextWidths[li];
        const justifySpaceCount =
          state.align === "justify" &&
          lineSoftWrapped[li] &&
          effectiveMaxWidth > lineW
            ? line.filter((rc) => rc.char === " " && !rc._hang).length
            : 0;
        const justifyExtra =
          justifySpaceCount > 0
            ? (effectiveMaxWidth - lineW) / justifySpaceCount
            : 0;
        const bounds = {
          minX: lineBounds[li].minX,
          maxX: Math.max(lineBounds[li].maxX, centerLineW),
        };
        const lineShift = getLineAlignmentShift(
          state.align,
          effectiveMaxWidth,
          bounds
        );
        const lineX = originX + lineShift;

        const textStartY = originY - totalHeight / 2;
        const baseCenterY =
          textStartY +
          lineVerticalOriginOffset +
          lineCenterBases[li] +
          lineVerticalOffsets[li];

        let spacesBefore = 0;
        for (const run of runs) {
          const rc0 = run.chars[0];

          const underline = !!rc0.underline;
          const strike = !!rc0.strike;
          const style = run.fontStyle;
          const runOriginX = lineX + run.runStartX;

          for (let i = 0; i < run.chars.length; i++) {
            const rc = run.chars[i];
            const pos = run.positions[i];
            const index = run.startIndex + i;
            const o = charOverrides[index] || emptyOverride;

            const arrangementOffset = rc.arrangementOffset || emptyOverride;
            const charCenterX = lineHasArrangement[li]
              ? originX +
                lineShift +
                rc._flowCenterX +
                (rc.arrangementOffset ? 0 : spacesBefore * justifyExtra) +
                o.x
              : runOriginX +
                pos.shapedX +
                pos.advance / 2 +
                spacesBefore * justifyExtra +
                o.x;
            const charCenterY =
              baseCenterY -
              (rc.arrangementOffset ? arrangementOffset.y : 0) -
              o.y;
            const rotation = o.rotation || 0;
            const opacity = o.opacity == null ? 1 : o.opacity;
            const scale = o.scale == null ? 1 : o.scale;
            const ch = rc.char === " " ? "\u00A0" : rc.char;
            const mask = state.charMasks[index] || null;

            const op = opPool.length ? opPool.pop() : {};
            op.text = ch;
            op.image = rc.image || null;
            op.x = charCenterX;
            op.y = charCenterY;
            op.baseX = charCenterX - o.x;
            op.baseY = charCenterY + o.y;
            op.rotation = rotation;
            op.opacity = opacity;
            op.scale = scale;
            op.perspectives = rc.perspectives || null;
            op.color = o.color || rc.color;
            op.font = style;
            op.rawFontFamily = rc0.font;
            op.letterSpacing = letterSpacing;
            op.underline = underline;
            op.strike = strike;
            op.width = pos.advance;
            op.dimensionScaleX = rc.dimensionScaleX || 1;
            op.dimensionScaleY = rc.dimensionScaleY || 1;
            op.mask = mask;
            op.charIndex = index;
            op.gradient = o.color ? null : rc.gradient || null;
            op.gradientSpanId = o.color ? null : rc.gradientSpanId || null;
            op.gradientOccurrenceIndex = o.color
              ? -1
              : rc.gradientOccurrenceIndex != null
                ? rc.gradientOccurrenceIndex
                : -1;
            op.blur = rc.blur || 0;
            op.shadow = rc.shadow || null;
            op.border = rc.border || null;
            op.layer = rc.layer || 0;
            op.fx = resolveEffectState(
              rc.effects,
              state.charEffects ? state.charEffects[index] : null
            );
            paintOps.push(op);
            paintOpsByCharIndex[index] = op;

            if (rc.char === " ") spacesBefore++;

            let box = charBoxes[index];
            if (!box) {
              box = {
                index,
                char: rc.char,
                tags: rc.tags,
                style: characterStyleSnapshot(rc),
              };
              charBoxes[index] = box;
            } else if (!styleSnapshotMatches(box.style, rc)) {
              box.style = characterStyleSnapshot(rc);
            }
            box.width = pos.advance;
            box.height = rc.size * (rc.dimensionScaleY || 1);
            box.x = charCenterX - originX;
            box.y = anchorY - charCenterY;
          }
        }
      }

      state.paintOps = paintOps;
      state.paintOpsByCharIndex = paintOpsByCharIndex;
      state.paintOpsKey = paintOpsKey;
      state.paintOpsGeometryKey = geometryKey;
      state.paintOpsLayout = layout;
      state.paintOpsTransformsVersion = state.charTransformsVersion;
      state.paintOpsMasksVersion = state.charMasksVersion;
      state.animationDirtyIndices.clear();
      state.charBoxes = charBoxes;
      state.charsByTag = charsByTag;
      state.drawableWidth = docW;
      state.drawableHeight = docH;

      const fingerprint =
        (fingerprintPaintOps(
          paintOps,
          docW,
          docH,
          state.align,
          layout.dimensions
        ) *
          33) ^
        Math.round(anchorY * destScale * 4);
      if (fingerprint === state.paintFingerprint && state.skinId !== null) {
        state.paintDirty = false;
        return;
      }
      state.paintFingerprint = fingerprint;
    } else if (!transformsUpdatedInPlace) {
      if (state.paintFingerprint !== null && state.skinId !== null) {
        state.paintDirty = false;
        return;
      }
    }

    const cullInfo = state.cullOffscreen
      ? computeCull(
          target,
          state,
          docW,
          docH,
          originX,
          anchorY != null ? anchorY : originY
        )
      : null;
    const hasPerspective = !!(
      layout.perspectiveGeometry &&
      layout.perspectiveGeometry.perspectives.length
    );
    const cull =
      !layout.hasArrangement && !hasPerspective && cullInfo && !cullInfo.unknown
        ? cullInfo
        : null;
    if (deferForWorkerGlyphs(target, state, paintOps, cull)) {
      state.paintFingerprint = null;
      return;
    }
    glyphWorker.waiters.delete(target);

    state.renderQueued = false;
    state.cullRegion = cullInfo;
    state.cullBounds = cull
      ? computeCullBounds(
          state,
          paintOps,
          cull,
          docW,
          docH,
          textBoxWidth,
          totalHeight,
          textBoxOffsetX,
          originX,
          originY
        )
      : null;
    const compositeStart = perfStart();
    compositeGlyphsAndPush(
      target,
      state,
      paintOps,
      docW,
      docH,
      textBoxWidth,
      totalHeight,
      textBoxOffsetX,
      originX,
      originY,
      anchorY,
      cull
    );
    perfEnd("render.composite", compositeStart);
    state.lastPaintAt = performance.now();
    state.workerDeferrals = 0;
    state.paintDirty = false;
    state.hasPaintedOnce = true;
    state.renderInFlight = false;
    state.renderPromise = null;
    if (state.renderQueued) {
      state.renderQueued = false;
      scheduleRender(target);
    }
    return Promise.resolve();
  }

  const lastCompositeCrop = {
    x: 0,
    y: 0,
    scale: destScale,
  };

  function paintOpsHaveMask(paintOps) {
    for (let i = 0; i < paintOps.length; i++) {
      if (paintOps[i].mask) return true;
    }
    return false;
  }

  function getStageMaskTransform(target) {
    const transform = getDrawableTransform(target);
    if (!transform) return null;
    if (
      !Number.isFinite(transform.x) ||
      !Number.isFinite(transform.y) ||
      !Number.isFinite(transform.direction)
    )
      return null;
    if (
      !Number.isFinite(transform.scaleX) ||
      !Number.isFinite(transform.scaleY)
    )
      return null;
    if (Math.abs(transform.scaleX) < 1e-9 || Math.abs(transform.scaleY) < 1e-9)
      return null;
    return transform;
  }

  function compositeGlyphsAndPush(
    target,
    state,
    paintOps,
    docW,
    docH,
    textWidth,
    textHeight,
    textBoxOffsetX,
    originX,
    originY,
    anchorY,
    cull
  ) {
    state.maskStageTransform = null;
    if (cull && cull.empty) {
      pushCanvasToDrawable(
        target,
        getEmptyCullCanvas(),
        docW,
        docH,
        originX,
        anchorY != null ? anchorY : originY,
        destScale
      );
      releaseStateOutputCanvas(state);
      return;
    }
    const pinnedKeys = new Set();
    for (let i = 0; i < paintOps.length; i++) {
      const op = paintOps[i];
      if (op.text === "\u00A0" || op.text === "") continue;
      if (cull && !opMayBeVisible(op, cull)) continue;
      pinnedKeys.add(
        glyphCacheKey(
          op.text,
          op.font["font-family"],
          op.font["font-size"],
          op.font["font-weight"],
          op.font["font-style"],
          destScale
        )
      );
    }
    pinGlyphKeysForFrame(pinnedKeys);
    const spriteAnchorY = anchorY != null ? anchorY : originY;
    let maskStage = null;
    if (state.mapMasksToStageCoordinates && paintOpsHaveMask(paintOps)) {
      maskStage = getStageMaskTransform(target);
      state.maskStageTransform = maskStage;
      if (!preDrawFlushActive) ensurePreDrawHook();
    }
    let canvas;
    try {
      canvas = compositeGlyphsToCanvasWebGL2(
        state,
        paintOps,
        docW,
        docH,
        textWidth,
        textHeight,
        textBoxOffsetX,
        originX,
        originY,
        cull,
        maskStage,
        spriteAnchorY
      );
    } finally {
      unpinGlyphKeysForFrame(pinnedKeys);
    }
    if (!canvas) {
      if (!webglUnavailableLogged) {
        webglUnavailableLogged = true;
        console.error(
          "[Iris Text] WebGL2 is not available in this environment; text cannot be rendered."
        );
      }
      return;
    }
    pushCanvasToDrawable(
      target,
      canvas,
      docW,
      docH,
      originX - lastCompositeCrop.x,
      (anchorY != null ? anchorY : originY) - lastCompositeCrop.y,
      lastCompositeCrop.scale
    );
  }

  const loadedDocumentFonts = new Set();
  for (const font of languageFonts) loadedDocumentFonts.add(font.id);
  const pendingDocumentFonts = new Map();
  const fontLoadMaxRetries = 8;
  const fontLoadRetryDelayMs = 150;

  function rerenderVisibleTextTargets(fonts) {
    for (const candidate of runtime.targets) {
      const state = candidate.getCustomState(stateKey);
      if (!state || !state.visible) continue;
      if (fonts && state.layoutFamilies instanceof Set) {
        let usesFont = false;
        for (const font of fonts) {
          if (state.layoutFamilies.has(font)) {
            usesFont = true;
            break;
          }
        }
        if (!usesFont) continue;
      }
      state.shapeKey = null;
      state.layoutKey = null;
      state.layout = null;
      state.paintFingerprint = null;
      scheduleRender(candidate);
    }
  }

  let rerenderVisibleTextTargetsQueued = false;
  let rerenderAllFonts = false;
  const pendingRerenderFonts = new Set();

  function requestRerenderVisibleTextTargets(fontId) {
    if (fontId === undefined) rerenderAllFonts = true;
    else pendingRerenderFonts.add(fontId);
    if (rerenderVisibleTextTargetsQueued) return;
    rerenderVisibleTextTargetsQueued = true;
    Promise.resolve().then(() => {
      rerenderVisibleTextTargetsQueued = false;
      const fonts = rerenderAllFonts ? null : new Set(pendingRerenderFonts);
      rerenderAllFonts = false;
      pendingRerenderFonts.clear();
      rerenderVisibleTextTargets(fonts);
    });
  }

  const fontProbeText = "AaBbGgQqWwZz01@#";
  const fontProbeControlFamilies = ["serif", "sans-serif", "monospace"];
  let fontProbeCtx = null;
  let fontProbeControlWidths = null;

  function getFontProbeCtx() {
    if (fontProbeCtx) return fontProbeCtx;
    const canvas = document.createElement("canvas");
    fontProbeCtx = canvas.getContext("2d");
    return fontProbeCtx;
  }

  function measureFontProbeWidth(fontFamilyCss) {
    const ctx = getFontProbeCtx();
    ctx.font = `16px ${fontFamilyCss}`;
    return ctx.measureText(fontProbeText).width;
  }

  function getFontProbeControlWidths() {
    if (fontProbeControlWidths) return fontProbeControlWidths;
    fontProbeControlWidths = fontProbeControlFamilies.map(
      measureFontProbeWidth
    );
    return fontProbeControlWidths;
  }

  function isFontActuallyRendering(fontId) {
    const rawFamily = `"${fontId}"`;
    const controlWidths = getFontProbeControlWidths();
    const testedWidths = fontProbeControlFamilies.map((fallback) =>
      measureFontProbeWidth(`${rawFamily}, ${fallback}`)
    );
    for (let i = 0; i < testedWidths.length; i++) {
      if (Math.abs(testedWidths[i] - controlWidths[i]) > 0.5) return true;
    }
    return false;
  }

  function ensureDocumentFont(fontId, attempt) {
    attempt = attempt || 0;
    if (
      !document.fonts ||
      loadedDocumentFonts.has(fontId) ||
      pendingDocumentFonts.has(fontId)
    )
      return;
    const fontSpec = `16px ${cssFontFamily(fontId)}`;
    const loadStart = perfStart();
    const promise = document.fonts
      .load(fontSpec, "M")
      .catch(() => [])
      .then((loadedFaces) => {
        perfEnd("font.load", loadStart);
        for (const face of loadedFaces) knownLoadedFontFaces.add(face);
        pendingDocumentFonts.delete(fontId);
        const apiReady =
          typeof document.fonts.check === "function"
            ? document.fonts.check(fontSpec, "M")
            : true;
        const ready = apiReady && isFontActuallyRendering(fontId);
        if (ready) {
          loadedDocumentFonts.add(fontId);
          invalidateGlyphCacheForFamily(cssFontFamily(fontId));
          charAdvanceCache.clear();
          soloAdvanceCache.clear();
          requestRerenderVisibleTextTargets(fontId);
          registerWorkerFont(fontId);
          if (!glyphWorker.enabled || glyphWorker.failed || !glyphWorker.worker) {
            scheduleMainThreadFontKerning(fontId, false);
          }
        } else if (attempt < fontLoadMaxRetries) {
          setTimeout(
            () => ensureDocumentFont(fontId, attempt + 1),
            fontLoadRetryDelayMs
          );
        } else {
          loadedDocumentFonts.add(fontId);
        }
      });
    pendingDocumentFonts.set(fontId, promise);
  }

  const fontCharsChecked = new Map();
  const knownLoadedFontFaces = new WeakSet();

  function ensureFontCoverage(richChars) {
    if (!document.fonts) return;
    let missing = null;
    for (let i = 0; i < richChars.length; i++) {
      const rc = richChars[i];
      const char = rc.char;
      if (char === "\n" || char === " " || char === "\u00A0") continue;
      if (!loadedDocumentFonts.has(rc.font)) continue;
      let seen = fontCharsChecked.get(rc.font);
      if (!seen) {
        seen = new Set();
        fontCharsChecked.set(rc.font, seen);
      }
      if (seen.has(char)) continue;
      seen.add(char);
      if (!missing) missing = new Map();
      missing.set(rc.font, (missing.get(rc.font) || "") + char);
    }
    if (!missing) return;
    for (const [fontId, chars] of missing) {
      document.fonts
        .load(`16px "${fontId}"`, chars)
        .catch(() => [])
        .then((faces) => {
          let discovered = false;
          for (const face of faces) {
            if (!knownLoadedFontFaces.has(face)) {
              knownLoadedFontFaces.add(face);
              discovered = true;
            }
          }
          if (!discovered) return;
          invalidateGlyphCacheForFamily(cssFontFamily(fontId));
          charAdvanceCache.clear();
          soloAdvanceCache.clear();
          requestRerenderVisibleTextTargets(fontId);
          if (glyphWorkerUsable()) {
            notifyWorkerFontCoverage(fontId, chars);
          } else if (!glyphWorker.enabled || glyphWorker.failed || !glyphWorker.worker) {
            scheduleMainThreadFontKerning(fontId, true);
          }
        });
    }
  }

  function preloadBuiltInFonts() {
    if (!document.fonts) return;
    const defaultFont = defaultBaseStyle().font;
    if (documentHasFontFace(defaultFont)) ensureDocumentFont(defaultFont);
    const connection =
      typeof navigator !== "undefined" ? navigator.connection : null;
    if (connection && connection.saveData) return;
    const queue = fontIds.filter((id) => id !== defaultFont);
    const loadNext = () => {
      while (queue.length) {
        const id = queue.shift();
        if (!documentHasFontFace(id)) continue;
        ensureDocumentFont(id);
        runWhenIdle(loadNext, 3000);
        return;
      }
    };
    runWhenIdle(loadNext, 3000);
  }

  function startupWarmup() {
    preloadBuiltInFonts();
    runWhenIdle(classifyDocumentFonts, 2000);
    runWhenIdle(() => {
      getGLCompositor();
    }, 2000);
  }

  function maskGroupKey(mask) {
    return (
      mask.targetName +
      "\u0001" +
      mask.costumeName +
      "\u0001" +
      (mask.x || 0) +
      "\u0001" +
      (mask.y || 0) +
      "\u0001" +
      (mask.zoom != null ? mask.zoom : 100) +
      "\u0001" +
      (mask.rotation || 0)
    );
  }

  function glyphDrawRectPx(op, shape) {
    const advanceCenterXEm = shape.baselineOriginXEm + shape.advance / 2;
    const baselineYFromLineCenter =
      (shape.fontAscentEm - shape.fontDescentEm) / 2;
    const scaleX = op.dimensionScaleX || 1;
    const scaleY = op.dimensionScaleY || 1;
    const drawXEm = op.x - advanceCenterXEm * scaleX;
    const drawYEm =
      op.y + baselineYFromLineCenter - shape.baselineOriginYEm * scaleY;
    const px = Math.round(drawXEm * destScale);
    const py = Math.round(drawYEm * destScale);
    return {
      px,
      py,
      w: shape.canvas.width * scaleX,
      h: shape.canvas.height * scaleY,
    };
  }

  function computeSeamlessMaskSpansByIndex(paintOps) {
    const spans = new Map();
    let groupIndices = null;
    let groupKey = null;
    let box = emptyAABB();

    const flushGroup = () => {
      if (!groupIndices || !groupIndices.length) return;
      if (!aabbIsFinite(box)) return;
      const spanW = Math.max(1, box.maxX - box.minX);
      const spanH = Math.max(1, box.maxY - box.minY);
      for (const gi of groupIndices) {
        spans.set(gi, {
          spanW,
          spanH,
          originX: box.minX,
          originY: box.minY,
        });
      }
    };

    for (let i = 0; i < paintOps.length; i++) {
      const op = paintOps[i];
      if (!op.mask || op.mask.seamless === false) {
        flushGroup();
        groupIndices = null;
        groupKey = null;
        continue;
      }

      const key = maskGroupKey(op.mask);
      if (groupKey !== key) {
        flushGroup();
        groupIndices = [];
        groupKey = key;
        box = emptyAABB();
      }
      groupIndices.push(op.charIndex);

      if (op.text === "\u00A0" || op.text === "") continue;

      const shape = getGlyphShapeForFontStyle(op.text, op.font);
      const rect = glyphDrawRectPx(op, shape);

      expandAABBToPoint(box, rect.px, rect.py);
      expandAABBToPoint(box, rect.px + rect.w, rect.py + rect.h);
    }
    flushGroup();

    return spans;
  }

  function getSeamlessMaskSpans(state, paintOps, layoutDocKey) {
    const cacheKey = layoutDocKey + "\u0003" + state.charMasksVersion;
    if (state.maskSpansCacheKey === cacheKey && state.maskSpansCache) {
      return state.maskSpansCache;
    }
    const spans = computeSeamlessMaskSpansByIndex(paintOps);
    state.maskSpansCacheKey = cacheKey;
    state.maskSpansCache = spans;
    return spans;
  }

  function computeGradientSpansByIndex(paintOps) {
    const spans = new Map();
    let groupIndices = null;
    let groupId = null;
    let box = emptyAABB();

    const flushGroup = () => {
      if (!groupIndices || !groupIndices.length) return;
      if (!aabbIsFinite(box)) return;
      const spanW = Math.max(1, box.maxX - box.minX);
      const spanH = Math.max(1, box.maxY - box.minY);
      for (const gi of groupIndices) {
        spans.set(gi, {
          spanW,
          spanH,
          originX: box.minX,
          originY: box.minY,
        });
      }
    };

    for (let i = 0; i < paintOps.length; i++) {
      const op = paintOps[i];
      if (!op.gradient || !op.gradientSpanId) {
        flushGroup();
        groupIndices = null;
        groupId = null;
        continue;
      }

      if (groupId !== op.gradientSpanId) {
        flushGroup();
        groupIndices = [];
        groupId = op.gradientSpanId;
        box = emptyAABB();
      }
      groupIndices.push(op.charIndex);

      if (op.text === "\u00A0" || op.text === "") continue;

      const shape = getGlyphShapeForFontStyle(op.text, op.font);
      const rect = glyphDrawRectPx({ ...op, x: op.baseX, y: op.baseY }, shape);
      const padYPx = Math.round(
        (shape.baselineOriginYEm - shape.fontAscentEm) * destScale
      );
      const inkTop = rect.py + padYPx;
      const inkBottom = rect.py + rect.h - padYPx;

      expandAABBToPoint(box, rect.px, inkTop);
      expandAABBToPoint(box, rect.px + rect.w, inkBottom);
    }
    flushGroup();

    return spans;
  }

  function getGradientSpans(state, paintOps, layoutDocKey) {
    const cacheKey =
      layoutDocKey +
      "\u0003" +
      state.charMaskGeometryVersion +
      "\u0003" +
      state.charTransformsVersion;
    if (state.gradientSpansCacheKey === cacheKey && state.gradientSpansCache) {
      return state.gradientSpansCache;
    }
    const spans = computeGradientSpansByIndex(paintOps);
    const finalSpans = state.typingBoxGradientSpans;
    if (finalSpans && finalSpans.size) {
      for (const [charIndex, finalSpan] of finalSpans) {
        spans.set(charIndex, finalSpan);
      }
    }
    state.gradientSpansCacheKey = cacheKey;
    state.gradientSpansCache = spans;
    return spans;
  }

  const glQuadVs = `#version 300 es
    layout(location=0) in vec2 a_corner;
    uniform vec2 u_canvasSize;
    uniform vec2 u_origin;
    uniform vec2 u_size;
    uniform vec2 u_pivot;
    uniform float u_rotation;
    uniform float u_scale;
    uniform vec2 u_globalScale;
    uniform vec4 u_perspectiveRect[4];
    uniform vec4 u_perspectiveTransform[4];
    uniform int u_perspectiveCount;
    out vec2 v_uv;
    void main() {
        vec2 local = a_corner * u_size;
        vec2 rel = (a_corner * u_size) - u_pivot;
        float c = cos(u_rotation);
        float s = sin(u_rotation);
        vec2 rotated = vec2(rel.x * c - rel.y * s, rel.x * s + rel.y * c) * u_scale;
        vec2 pos = u_origin + u_pivot + rotated;
        float perspectiveW = 1.0;
        for (int i = 0; i < 4; i++) {
            if (i >= u_perspectiveCount) break;
            vec4 rect = u_perspectiveRect[i];
            vec4 transform = u_perspectiveTransform[i];
            if (rect.z <= 0.0 || rect.w <= 0.0) continue;
            vec2 q = (pos - rect.xy) / rect.zw;
            if (q.x < -0.02 || q.x > 1.02 || q.y < -0.02 || q.y > 1.02) continue;
            q -= vec2(0.5);
            float rc = cos(transform.w);
            float rs = sin(transform.w);
            q = mat2(rc, rs, -rs, rc) * q;
            q += vec2(0.5 + transform.y / rect.z, 0.5 + transform.z / rect.w);
            float denominator = 1.0 + transform.x * q.x;
            if (denominator <= 0.02) continue;
            pos = rect.xy + vec2(q.x, q.y + transform.x * q.x) / denominator * rect.zw;
            perspectiveW *= denominator;
        }
        pos *= u_globalScale;
        vec2 clip = (pos / u_canvasSize) * 2.0 - 1.0;
        gl_Position = vec4(clip.x * perspectiveW, -clip.y * perspectiveW, 0.0, perspectiveW);
        v_uv = a_corner;
    }`;

  const glFxSource = `
    uniform int u_fx;
    uniform vec2 u_fxA;
    uniform vec2 u_fxB;
    uniform vec2 u_fxSkin;
    uniform vec4 u_fxGeo;
    uniform vec4 u_fxCol;
    uniform vec3 u_fxRgb;

    const float fxEpsilon = 1e-3;

    vec3 fxRgb2Hsv(vec3 rgb) {
        const vec4 hueOffsets = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
        vec4 temp1 = rgb.b > rgb.g ? vec4(rgb.bg, hueOffsets.wz) : vec4(rgb.gb, hueOffsets.xy);
        vec4 temp2 = rgb.r > temp1.x ? vec4(rgb.r, temp1.yzx) : vec4(temp1.xyw, rgb.r);
        float m = min(temp2.y, temp2.w);
        float C = temp2.x - m;
        float V = temp2.x;
        return vec3(
            abs(temp2.z + (temp2.w - temp2.y) / (6.0 * C + fxEpsilon)),
            C / (temp2.x + fxEpsilon),
            V
        );
    }

    vec3 fxHsv2Rgb(vec3 hsv) {
        float r = abs(hsv.x * 6.0 - 3.0) - 1.0;
        float g = 2.0 - abs(hsv.x * 6.0 - 2.0);
        float b = 2.0 - abs(hsv.x * 6.0 - 4.0);
        vec3 rgb = clamp(vec3(r, g, b), 0.0, 1.0);
        float c = hsv.z * hsv.y;
        return rgb * c + hsv.z - c;
    }

    vec2 fxWarpChar(vec2 c) {
        vec2 w = c;
        if (c.x >= 0.0 && c.x <= 1.0 && c.y >= 0.0 && c.y <= 1.0) {
            if ((u_fx & 16) != 0) {
                w = fract(u_fxGeo.x * w);
            }
            if ((u_fx & 8) != 0) {
                vec2 texel = u_fxSkin / u_fxGeo.y;
                w = (floor(w * texel) + vec2(0.5)) / texel;
            }
        }
        if ((u_fx & 4) != 0) {
            vec2 offset = w - vec2(0.5);
            float magnitude = length(offset);
            float factor = max(1.0 - (magnitude / 0.5), 0.0);
            float angle = u_fxGeo.z * factor * factor;
            float sinA = sin(angle);
            float cosA = cos(angle);
            mat2 rotation = mat2(cosA, -sinA, sinA, cosA);
            w = rotation * offset + vec2(0.5);
        }
        if ((u_fx & 2) != 0) {
            vec2 v = (w - vec2(0.5)) / vec2(0.5);
            float len = length(v);
            if (len > 0.0) {
                float r = pow(min(len, 1.0), u_fxGeo.w) * max(1.0, len);
                w = vec2(0.5) + r * (v / len) * vec2(0.5);
            }
        }
        return w;
    }

    vec2 fxWarp(vec2 uv) {
        if ((u_fx & 30) == 0) return uv;
        return (fxWarpChar(uv * u_fxA + u_fxB) - u_fxB) / u_fxA;
    }

    vec3 fxColor(vec3 rgb) {
        if ((u_fx & 993) == 0) return rgb;
        rgb = clamp(rgb, 0.0, 1.0);
        if ((u_fx & 1) != 0) {
            vec3 hsv = fxRgb2Hsv(rgb);
            const float minLightness = 0.11 / 2.0;
            const float minSaturation = 0.09;
            if (hsv.z < minLightness) hsv = vec3(0.0, 1.0, minLightness);
            else if (hsv.y < minSaturation) hsv = vec3(0.0, minSaturation, hsv.z);
            hsv.x = mod(hsv.x + u_fxCol.x, 1.0);
            if (hsv.x < 0.0) hsv.x += 1.0;
            rgb = fxHsv2Rgb(hsv);
        }
        if ((u_fx & 64) != 0) {
            vec3 hsv = fxRgb2Hsv(rgb);
            hsv.y = hsv.y * max(u_fxCol.z, 0.0);
            rgb = fxHsv2Rgb(hsv);
        }
        if ((u_fx & 32) != 0) {
            rgb = clamp(rgb + vec3(u_fxCol.y), 0.0, 1.0);
        }
        if ((u_fx & 128) != 0) rgb.r *= max(u_fxRgb.x, 0.0);
        if ((u_fx & 256) != 0) rgb.g *= max(u_fxRgb.y, 0.0);
        if ((u_fx & 512) != 0) rgb.b *= max(u_fxRgb.z, 0.0);
        return clamp(rgb, 0.0, 1.0);
    }

    float fxAlpha(float a) {
        return (u_fx & 1024) != 0 ? clamp(a * u_fxCol.w, 0.0, 1.0) : a;
    }
    `;

  const glDitherSource = `
    highp uint ditherPcg(highp uint v) {
        highp uint state = v * 747796405u + 2891336453u;
        highp uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
        return (word >> 22u) ^ word;
    }

    float ditherNoise(vec2 fragCoord) {
        highp uvec2 cell = uvec2(ivec2(fragCoord));
        highp uint h1 = ditherPcg(cell.x + ditherPcg(cell.y));
        highp uint h2 = ditherPcg(h1 + 2891336453u);
        float r1 = float(h1 >> 8u) * (1.0 / 16777216.0);
        float r2 = float(h2 >> 8u) * (1.0 / 16777216.0);
        return r1 + r2 - 1.0;
    }
    `;

  const glGlyphFs = `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform sampler2D u_tex;
    uniform vec4 u_tint;
    uniform float u_alpha;
    uniform float u_dither;
    uniform int u_mode;
    uniform vec4 u_gradStops[8];
    uniform vec2 u_gradLocalOrigin;
    uniform vec2 u_gradGlyphSize;
    uniform int u_gradCount;
    uniform vec2 u_gradAxis0;
    uniform vec2 u_gradAxis1;
    uniform vec2 u_gradCenter;
    uniform float u_gradRadius;
    uniform int u_gradType;
    uniform float u_gradStartAngle;
    uniform vec4 u_fxRect;
    out vec4 fragColor;
    ${glFxSource}
    ${glDitherSource}

    const float PI = 3.14159265358979;

    vec4 sampleGradient(vec2 posPx) {
        float t;
        if (u_gradType == 1) {
            t = clamp(distance(posPx, u_gradCenter) / max(u_gradRadius, 0.0001), 0.0, 1.0);
        } else if (u_gradType == 2) {
            vec2 d = posPx - u_gradCenter;
            float ang = atan(d.x, -d.y) - u_gradStartAngle;
            ang = mod(ang, 2.0 * PI);
            if (ang < 0.0) ang += 2.0 * PI;
            t = ang / (2.0 * PI);
        } else {
            vec2 d = posPx - u_gradAxis0;
            vec2 axis = u_gradAxis1 - u_gradAxis0;
            float len2 = dot(axis, axis);
            t = len2 > 0.0001 ? clamp(dot(d, axis) / len2, 0.0, 1.0) : 0.0;
        }
        int count = u_gradCount;
        if (count <= 1) return u_gradStops[0];
        float scaled = t * float(count - 1);
        int i0 = int(floor(scaled));
        i0 = clamp(i0, 0, count - 2);
        float frac = scaled - float(i0);
        vec4 c0 = u_gradStops[i0];
        vec4 c1 = u_gradStops[i0 + 1];
        return mix(c0, c1, frac);
    }

    void main() {
        bool fxOn = u_fx != 0;
        if (u_mode == 3) {
            vec2 w = fxOn ? fxWarpChar(v_uv * u_fxA + u_fxB) : v_uv;
            vec2 px = max(fwidth(v_uv), vec2(1e-6));
            vec2 d = min(w - u_fxRect.xy, u_fxRect.zw - w) / px;
            float coverage = clamp(min(d.x, d.y) + 0.5, 0.0, 1.0);
            if (fxOn) coverage = fxAlpha(coverage);
            vec3 lineRgb = fxOn ? fxColor(u_tint.rgb) : u_tint.rgb;
            float lineA = u_tint.a * coverage * u_alpha;
            fragColor = vec4(lineRgb * lineA, lineA);
            return;
        }
        vec2 tuv = fxOn ? fxWarp(v_uv) : v_uv;
        if (u_mode == 2) {
            vec4 src = texture(u_tex, tuv);
            float srcA = fxOn ? fxAlpha(src.a) : src.a;
            float noise = ditherNoise(gl_FragCoord.xy);
            float dither = srcA > 0.00001 ? noise * u_dither : 0.0;
            float outA = clamp(srcA * u_alpha + dither, 0.0, 1.0);
            vec3 srcRgb = fxOn ? fxColor(src.rgb) : src.rgb;
            fragColor = vec4(srcRgb * outA, outA);
            return;
        }
        float a = texture(u_tex, tuv).a;
        if (fxOn) a = fxAlpha(a);
        vec4 base;
        if (u_mode == 1) {
            vec2 posPx = u_gradLocalOrigin + tuv * u_gradGlyphSize;
            base = sampleGradient(posPx);
        } else {
            base = u_tint;
        }
        vec3 baseRgb = fxOn ? fxColor(base.rgb) : base.rgb;
        float noise = ditherNoise(gl_FragCoord.xy);
        float dither = a > 0.00001 ? noise * u_dither : 0.0;
        float outA = clamp(base.a * a * u_alpha + dither, 0.0, 1.0);
        fragColor = vec4(baseRgb * outA, outA);
    }`;

  const glSolidFs = `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform vec4 u_color;
    out vec4 fragColor;
    void main() {
        fragColor = vec4(u_color.rgb * u_color.a, u_color.a);
    }`;

  const glEffectFs = `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform sampler2D u_tex;
    out vec4 fragColor;
    void main() {
        fragColor = texture(u_tex, vec2(v_uv.x, 1.0 - v_uv.y));
    }`;

  const glRoundRectFs = `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform vec2 u_size;
    uniform float u_radius;
    uniform vec4 u_color;
    out vec4 fragColor;
    void main() {
        vec2 p = (v_uv - 0.5) * u_size;
        vec2 halfSize = u_size * 0.5;
        vec2 q = abs(p) - halfSize + u_radius;
        float inner = min(max(q.x, q.y), 0.0);
        float outer = length(max(q, 0.0));
        float dist = inner + outer - u_radius;
        float aa = 1.0;
        float alpha = 1.0 - smoothstep(-aa, aa, dist);
        float outA = u_color.a * alpha;
        fragColor = vec4(u_color.rgb * outA, outA);
    }`;

  const glBorderedRoundRectFs = `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform vec2 u_size;
    uniform float u_outerRadius;
    uniform float u_borderInset;
    uniform float u_innerRadius;
    uniform vec4 u_fillColor;
    uniform vec4 u_borderColor;
    out vec4 fragColor;
    float sdRoundRect(vec2 p, vec2 halfSize, float radius) {
        vec2 q = abs(p) - halfSize + radius;
        float inner = min(max(q.x, q.y), 0.0);
        float outer = length(max(q, 0.0));
        return inner + outer - radius;
    }
    void main() {
        vec2 p = (v_uv - 0.5) * u_size;
        vec2 outerHalf = u_size * 0.5;
        vec2 innerHalf = outerHalf - vec2(u_borderInset);
        float aa = 1.0;
        float outerDist = sdRoundRect(p, outerHalf, u_outerRadius);
        float outerAlpha = 1.0 - smoothstep(-aa, aa, outerDist);
        float innerDist = sdRoundRect(p, innerHalf, u_innerRadius);
        float fillCoverage = 1.0 - smoothstep(-aa, aa, innerDist);
        vec4 fillPremult = vec4(u_fillColor.rgb * u_fillColor.a, u_fillColor.a);
        vec4 borderPremult = vec4(u_borderColor.rgb * u_borderColor.a, u_borderColor.a);
        vec4 composited = mix(borderPremult, fillPremult, fillCoverage);
        composited *= outerAlpha;
        fragColor = composited;
    }`;

  const glMaskWipeFs = `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform sampler2D u_glyphTex;
    uniform sampler2D u_patternTex;
    uniform mat3 u_patternMatrix;
    uniform vec2 u_texSizePx;
    uniform vec2 u_wipeOriginPx;
    uniform float u_alpha;
    uniform vec4 u_baseColor;
    uniform float u_maskOpacity;
    uniform int u_useGlyphColor;
    uniform int u_hasWipe;
    uniform int u_wipeInvert;
    uniform vec2 u_wipeAxis;
    uniform float u_wipeStart;
    uniform float u_wipeEnd;
    uniform ivec2 u_patternWrap;
    out vec4 fragColor;
    ${glFxSource}
    float wrapPatternAxis(float v, int mode, float halfTexel, inout bool outside) {
        if (mode == 0) { return fract(v); }
        if (mode == 1) {
            float m = mod(v, 2.0);
            v = m > 1.0 ? 2.0 - m : m;
        } else if (mode == 3 && (v < 0.0 || v > 1.0)) {
            outside = true;
        }
        return clamp(v, halfTexel, 1.0 - halfTexel);
    }
    void main() {
        bool fxOn = u_fx != 0;
        vec2 tuv = fxOn ? fxWarp(v_uv) : v_uv;
        vec4 glyph = texture(u_glyphTex, tuv);
        float glyphA = glyph.a;
        if (fxOn) glyphA = fxAlpha(glyphA);
        if (glyphA <= 0.0) { discard; }
        vec2 localPx = tuv * u_texSizePx;
        vec2 absPx = u_wipeOriginPx + localPx;
        vec3 sampledUv = u_patternMatrix * vec3(absPx, 1.0);
        vec2 patternHalfTexel = 0.5 / vec2(textureSize(u_patternTex, 0));
        bool patternOutside = false;
        vec2 patternUv = vec2(
            wrapPatternAxis(sampledUv.x, u_patternWrap.x, patternHalfTexel.x, patternOutside),
            wrapPatternAxis(sampledUv.y, u_patternWrap.y, patternHalfTexel.y, patternOutside)
        );
        vec4 patternColor = patternOutside ? vec4(0.0) : texture(u_patternTex, patternUv);
        float wipeAlpha = 1.0;
        if (u_hasWipe == 1) {
            float t = dot(absPx, u_wipeAxis);
            float s = smoothstep(u_wipeStart, u_wipeEnd, t);
            wipeAlpha = u_wipeInvert == 1 ? s : (1.0 - s);
        }
        float maskBlend = clamp(patternColor.a * u_maskOpacity * wipeAlpha, 0.0, 1.0);
        float outA = glyphA * u_alpha;
        vec3 baseRgb = u_useGlyphColor == 1 ? glyph.rgb : u_baseColor.rgb;
        if (fxOn) baseRgb = fxColor(baseRgb);
        vec3 patternRgb = fxOn ? fxColor(patternColor.rgb) : patternColor.rgb;
        fragColor = vec4(mix(baseRgb, patternRgb, maskBlend) * outA, outA);
    }`;

  function glCompileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error("could not compile shader: " + info);
    }
    return shader;
  }

  function glLinkProgram(gl, vsSource, fsSource) {
    const vs = glCompileShader(gl, gl.VERTEX_SHADER, vsSource);
    const fs = glCompileShader(gl, gl.FRAGMENT_SHADER, fsSource);
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error("could not link program: " + info);
    }
    return program;
  }

  function glUniformLocations(gl, program, names) {
    const locations = {};
    for (const name of names)
      locations[name] = gl.getUniformLocation(program, name);
    return locations;
  }

  let glCompositorInstance = null;
  let glCompositorFailed = false;
  let webglUnavailableLogged = false;

  const stateOutputCanvases = new WeakMap();

  function getStateOutputCanvas(state) {
    let output = stateOutputCanvases.get(state);
    if (!output) {
      const canvas = document.createElement("canvas");
      output = { canvas, ctx: canvas.getContext("2d") };
      stateOutputCanvases.set(state, output);
    }
    return output;
  }

  function releaseStateOutputCanvas(state) {
    const output = stateOutputCanvases.get(state);
    if (!output) return;
    stateOutputCanvases.delete(state);
    output.canvas.width = 0;
    output.canvas.height = 0;
  }

  function textImageDataURI(state) {
    const output = stateOutputCanvases.get(state);
    if (
      !output ||
      !output.serial ||
      !output.canvas.width ||
      !output.canvas.height
    )
      return "";
    if (output.uri) return output.uri;
    if (output.uriJob) return output.uriJob.promise;

    const canvas = output.canvas;
    const serial = output.serial;
    const job = { promise: null };
    job.promise = new Promise((resolve) => {
      const finish = (uri) => {
        if (output.uriJob === job) output.uriJob = null;
        if (uri && output.serial === serial) output.uri = uri;
        resolve(uri);
      };
      const fallback = () => {
        try {
          finish(canvas.toDataURL("image/png"));
        } catch (e) {
          finish("");
        }
      };
      try {
        canvas.toBlob((blob) => {
          if (!blob) {
            fallback();
            return;
          }
          const reader = new FileReader();
          reader.onload = () =>
            finish(typeof reader.result === "string" ? reader.result : "");
          reader.onerror = fallback;
          reader.readAsDataURL(blob);
        }, "image/png");
      } catch (e) {
        fallback();
      }
    });
    output.uriJob = job;
    return job.promise;
  }

  function whenTextPainted(target, state) {
    const deadline = performance.now() + 2000;
    const step = () => {
      if (!state.visible || performance.now() > deadline)
        return Promise.resolve();
      if (pendingRenderTargets.has(target))
        return flushRenderIfDirty(target).then(step);
      if (!state.paintDirty) return Promise.resolve();
      return new Promise((resolve) => setTimeout(resolve, 8)).then(step);
    };
    return step();
  }

  function createGLCompositor() {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      preserveDrawingBuffer: false,
      depth: false,
      stencil: false,
    });
    if (!gl) return null;

    const quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const quadVao = gl.createVertexArray();
    gl.bindVertexArray(quadVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    const glyphProgram = glLinkProgram(gl, glQuadVs, glGlyphFs);
    const solidProgram = glLinkProgram(gl, glQuadVs, glSolidFs);
    const roundRectProgram = glLinkProgram(gl, glQuadVs, glRoundRectFs);
    const borderedRoundRectProgram = glLinkProgram(
      gl,
      glQuadVs,
      glBorderedRoundRectFs
    );
    const maskWipeProgram = glLinkProgram(gl, glQuadVs, glMaskWipeFs);
    const effectProgram = glLinkProgram(gl, glQuadVs, glEffectFs);
    const imageBlurVs = `#version 300 es
        layout(location=0) in vec2 a_corner;
        out vec2 v_uv;
        void main() {
            gl_Position = vec4(a_corner * 2.0 - 1.0, 0.0, 1.0);
            v_uv = a_corner;
        }`;
    const imageBlurFs = `#version 300 es
        precision highp float;
        in vec2 v_uv;
        uniform sampler2D u_tex;
        uniform vec2 u_sourceSize;
        uniform vec2 u_outputSize;
        uniform vec2 u_pad;
        uniform vec2 u_direction;
        uniform float u_scale;
        uniform float u_radius;
        uniform float u_dither;
        out vec4 fragColor;
        ${glDitherSource}
        void main() {
            vec2 pixel = (v_uv * u_outputSize - u_pad) / u_scale;
            float sigma = max(u_radius, 0.5);
            float extent = sigma * 3.5;
            float stepPx = max(1.0, extent / 150.0);
            int tapCount = int(ceil(extent / stepPx));
            float invTwoSigmaSq = 0.5 / (sigma * sigma);
            vec2 originUv = pixel / u_sourceSize;
            vec2 stepUv = u_direction * (stepPx / u_scale) / u_sourceSize;
            vec3 colorSum = vec3(0.0);
            float alphaSum = 0.0;
            float total = 0.0;
            for (int i = -tapCount; i <= tapCount; i++) {
                float offsetPx = float(i) * stepPx;
                float weight = exp(-offsetPx * offsetPx * invTwoSigmaSq);
                vec2 uv = originUv + stepUv * float(i);
                total += weight;
                if (all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)))) {
                    vec4 sampleColor = texture(u_tex, uv);
                    float contribution = sampleColor.a * weight;
                    alphaSum += contribution;
                    colorSum += sampleColor.rgb * contribution;
                }
            }
            if (alphaSum <= 0.00001 || total <= 0.00001) {
                fragColor = vec4(0.0);
            } else {
                float dither = ditherNoise(gl_FragCoord.xy) * u_dither / 255.0;
                fragColor = vec4(clamp(colorSum / alphaSum + dither, 0.0, 1.0), clamp(alphaSum / total + dither, 0.0, 1.0));
            }
        }`;
    const imageBlurProgram = glLinkProgram(gl, imageBlurVs, imageBlurFs);
    const imageBlurUniforms = glUniformLocations(gl, imageBlurProgram, [
      "u_tex",
      "u_sourceSize",
      "u_outputSize",
      "u_pad",
      "u_direction",
      "u_scale",
      "u_radius",
      "u_dither",
    ]);
    const shapeDilateFs = `#version 300 es
        precision highp float;
        in vec2 v_uv;
        uniform sampler2D u_tex;
        uniform vec2 u_sourceSize;
        uniform vec2 u_outputSize;
        uniform vec2 u_pad;
        uniform float u_scale;
        uniform float u_radius;
        out vec4 fragColor;
        const float PI = 3.14159265358979;
        void main() {
            vec2 pixel = (v_uv * u_outputSize - u_pad) / u_scale;
            float alpha = 0.0;
            vec2 centerUv = pixel / u_sourceSize;
            if (all(greaterThanEqual(centerUv, vec2(0.0))) && all(lessThanEqual(centerUv, vec2(1.0)))) {
                alpha = texture(u_tex, centerUv).a;
            }
            for (int ring = 1; ring <= 3; ring++) {
                float distancePx = u_radius * float(ring) / 3.0;
                for (int i = 0; i < 48; i++) {
                    float angle = 2.0 * PI * float(i) / 48.0;
                    vec2 offset = vec2(cos(angle), sin(angle)) * distancePx / u_scale;
                    vec2 uv = (pixel + offset) / u_sourceSize;
                    if (all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)))) {
                        alpha = max(alpha, texture(u_tex, uv).a);
                    }
                }
            }
            fragColor = vec4(1.0, 1.0, 1.0, alpha);
        }`;
    const shapeDilateProgram = glLinkProgram(gl, imageBlurVs, shapeDilateFs);
    const shapeDilateUniforms = glUniformLocations(gl, shapeDilateProgram, [
      "u_tex",
      "u_sourceSize",
      "u_outputSize",
      "u_pad",
      "u_scale",
      "u_radius",
    ]);

    const glyphUniforms = glUniformLocations(gl, glyphProgram, [
      "u_canvasSize",
      "u_origin",
      "u_size",
      "u_pivot",
      "u_rotation",
      "u_scale",
      "u_globalScale",
      "u_tex",
      "u_tint",
      "u_alpha",
      "u_dither",
      "u_mode",
      "u_gradStops[0]",
      "u_gradLocalOrigin",
      "u_gradGlyphSize",
      "u_gradCount",
      "u_gradAxis0",
      "u_gradAxis1",
      "u_gradCenter",
      "u_gradRadius",
      "u_gradType",
      "u_gradStartAngle",
      "u_fx",
      "u_fxA",
      "u_fxB",
      "u_fxSkin",
      "u_fxGeo",
      "u_fxCol",
      "u_fxRgb",
      "u_fxRect",
      "u_perspectiveRect[0]",
      "u_perspectiveTransform[0]",
      "u_perspectiveCount",
    ]);
    glyphUniforms.u_gradStopsBase = gl.getUniformLocation(
      glyphProgram,
      "u_gradStops[0]"
    );

    const solidUniforms = glUniformLocations(gl, solidProgram, [
      "u_canvasSize",
      "u_origin",
      "u_size",
      "u_pivot",
      "u_rotation",
      "u_scale",
      "u_globalScale",
      "u_color",
      "u_perspectiveRect[0]",
      "u_perspectiveTransform[0]",
      "u_perspectiveCount",
    ]);
    const roundRectUniforms = glUniformLocations(gl, roundRectProgram, [
      "u_canvasSize",
      "u_origin",
      "u_size",
      "u_pivot",
      "u_rotation",
      "u_scale",
      "u_globalScale",
      "u_radius",
      "u_color",
      "u_perspectiveRect[0]",
      "u_perspectiveTransform[0]",
      "u_perspectiveCount",
    ]);
    const borderedRoundRectUniforms = glUniformLocations(
      gl,
      borderedRoundRectProgram,
      [
        "u_canvasSize",
        "u_origin",
        "u_size",
        "u_pivot",
        "u_rotation",
        "u_scale",
        "u_globalScale",
        "u_outerRadius",
        "u_borderInset",
        "u_innerRadius",
        "u_fillColor",
        "u_borderColor",
        "u_perspectiveRect[0]",
        "u_perspectiveTransform[0]",
        "u_perspectiveCount",
      ]
    );
    const maskWipeUniforms = glUniformLocations(gl, maskWipeProgram, [
      "u_canvasSize",
      "u_origin",
      "u_size",
      "u_pivot",
      "u_rotation",
      "u_scale",
      "u_globalScale",
      "u_glyphTex",
      "u_patternTex",
      "u_patternMatrix",
      "u_texSizePx",
      "u_wipeOriginPx",
      "u_alpha",
      "u_baseColor",
      "u_maskOpacity",
      "u_useGlyphColor",
      "u_hasWipe",
      "u_wipeInvert",
      "u_wipeAxis",
      "u_wipeStart",
      "u_wipeEnd",
      "u_patternWrap",
      "u_fx",
      "u_fxA",
      "u_fxB",
      "u_fxSkin",
      "u_fxGeo",
      "u_fxCol",
      "u_fxRgb",
      "u_perspectiveRect[0]",
      "u_perspectiveTransform[0]",
      "u_perspectiveCount",
    ]);

    const effectUniforms = glUniformLocations(gl, effectProgram, [
      "u_canvasSize",
      "u_origin",
      "u_size",
      "u_pivot",
      "u_rotation",
      "u_scale",
      "u_globalScale",
      "u_tex",
      "u_perspectiveRect[0]",
      "u_perspectiveTransform[0]",
      "u_perspectiveCount",
    ]);

    const viewportDims = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    const detectedMaxSide = Math.min(
      gl.getParameter(gl.MAX_TEXTURE_SIZE) || Infinity,
      gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || Infinity,
      viewportDims ? Math.min(viewportDims[0], viewportDims[1]) : Infinity
    );
    const maxSide =
      Number.isFinite(detectedMaxSide) && detectedMaxSide > 0
        ? detectedMaxSide
        : 2048;
    const floatColorBuffer =
      !!gl.getExtension("EXT_color_buffer_float") ||
      !!gl.getExtension("EXT_color_buffer_half_float");
    const useFloatBlurTargets =
      floatColorBuffer &&
      (() => {
        const probeTexture = gl.createTexture();
        const probeFramebuffer = gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_2D, probeTexture);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA16F,
          1,
          1,
          0,
          gl.RGBA,
          gl.HALF_FLOAT,
          null
        );
        gl.bindFramebuffer(gl.FRAMEBUFFER, probeFramebuffer);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          probeTexture,
          0
        );
        const complete =
          gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.deleteFramebuffer(probeFramebuffer);
        gl.deleteTexture(probeTexture);
        return complete;
      })();

    const glyphTextures = new WeakMap();
    const maskPatternTextures = new Map();
    const imageBlurCache = new WeakMap();
    const shapeDilateCache = new WeakMap();
    const imageBlurFramebuffer = gl.createFramebuffer();

    function getGlyphTexture(shape, forceUpload) {
      const filter =
        shape.isImage && !globalImageSmoothing ? gl.NEAREST : gl.LINEAR;
      if (shape.webglTexture) {
        gl.bindTexture(gl.TEXTURE_2D, shape.webglTexture);
        if (shape.webglFilter !== filter) {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
          shape.webglFilter = filter;
        }
        return shape.webglTexture;
      }
      let tex = glyphTextures.get(shape);
      if (
        !forceUpload &&
        tex &&
        tex.canvas === shape.canvas &&
        tex.w === shape.canvas.width &&
        tex.h === shape.canvas.height
      ) {
        gl.bindTexture(gl.TEXTURE_2D, tex.texture);
        if (tex.filter !== filter) {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
          tex.filter = filter;
        }
        return tex.texture;
      }
      if (!tex) {
        tex = { texture: gl.createTexture() };
        glyphTextures.set(shape, tex);
      }
      gl.bindTexture(gl.TEXTURE_2D, tex.texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        shape.canvas
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      tex.canvas = shape.canvas;
      tex.w = shape.canvas.width;
      tex.h = shape.canvas.height;
      tex.filter = filter;
      return tex.texture;
    }

    function evictGlyphTexture(shape) {
      const tex = glyphTextures.get(shape);
      if (tex) {
        gl.deleteTexture(tex.texture);
        glyphTextures.delete(shape);
      }
      const blurred = imageBlurCache.get(shape);
      if (blurred) {
        for (const entry of blurred.values())
          gl.deleteTexture(entry.webglTexture);
        imageBlurCache.delete(shape);
      }
      const dilated = shapeDilateCache.get(shape);
      if (dilated) {
        for (const entry of dilated.values())
          gl.deleteTexture(entry.webglTexture);
        shapeDilateCache.delete(shape);
      }
    }

    function getBlurredShape(shape, blurPxRaw) {
      const radius = quantizeBlurPx(blurPxRaw);
      if (!(radius > 0)) return null;
      let cache = imageBlurCache.get(shape);
      if (!cache) {
        cache = new Map();
        imageBlurCache.set(shape, cache);
      }
      const key = String(radius);
      const cached = cache.get(key);
      if (cached) return cached;
      const pad = Math.ceil(radius * 5) + 2;
      const fullOutputW = shape.canvas.width + pad * 2;
      const fullOutputH = shape.canvas.height + pad * 2;
      const textureScale = Math.min(
        1,
        maxSide / fullOutputW,
        maxSide / fullOutputH
      );
      const outputW = Math.max(1, Math.ceil(fullOutputW * textureScale));
      const outputH = Math.max(1, Math.ceil(fullOutputH * textureScale));
      const makeTexture = (width, height) => {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        const internalFormat = useFloatBlurTargets ? gl.RGBA16F : gl.RGBA;
        const type = useFloatBlurTargets ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          internalFormat,
          width,
          height,
          0,
          gl.RGBA,
          type,
          null
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return texture;
      };
      const intermediate = makeTexture(outputW, outputH);
      const resultTexture = makeTexture(outputW, outputH);
      const previousFramebuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING);
      const previousViewport = gl.getParameter(gl.VIEWPORT);
      const blendEnabled = gl.isEnabled(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, imageBlurFramebuffer);
      gl.viewport(0, 0, outputW, outputH);
      gl.disable(gl.BLEND);
      gl.useProgram(imageBlurProgram);
      gl.bindVertexArray(quadVao);
      gl.uniform1i(imageBlurUniforms.u_tex, 0);
      gl.uniform2f(imageBlurUniforms.u_outputSize, outputW, outputH);
      gl.uniform1f(imageBlurUniforms.u_dither, useFloatBlurTargets ? 0 : 1);
      const drawBlurPass = (
        sourceTexture,
        sourceW,
        sourceH,
        targetTexture,
        padPx,
        direction,
        scale,
        passRadius
      ) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, imageBlurFramebuffer);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          targetTexture,
          0
        );
        gl.bindTexture(gl.TEXTURE_2D, sourceTexture);
        gl.uniform2f(imageBlurUniforms.u_sourceSize, sourceW, sourceH);
        gl.uniform2f(imageBlurUniforms.u_pad, padPx, padPx);
        gl.uniform2f(imageBlurUniforms.u_direction, direction[0], direction[1]);
        gl.uniform1f(imageBlurUniforms.u_scale, scale);
        gl.uniform1f(imageBlurUniforms.u_radius, passRadius);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      drawBlurPass(
        getGlyphTexture(shape),
        shape.canvas.width,
        shape.canvas.height,
        intermediate,
        pad * textureScale,
        [1, 0],
        textureScale,
        radius * textureScale
      );
      drawBlurPass(
        intermediate,
        outputW,
        outputH,
        resultTexture,
        0,
        [0, 1],
        1,
        radius * textureScale
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, previousFramebuffer);
      gl.viewport(
        previousViewport[0],
        previousViewport[1],
        previousViewport[2],
        previousViewport[3]
      );
      if (blendEnabled) gl.enable(gl.BLEND);
      else gl.disable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.blendEquation(gl.FUNC_ADD);
      gl.deleteTexture(intermediate);
      const blurred = {
        canvas: { width: fullOutputW, height: fullOutputH },
        webglTexture: resultTexture,
        offsetX: -pad,
        offsetY: -pad,
        isBlurredTexture: true,
        advance: shape.advance,
        baselineOriginXEm: shape.baselineOriginXEm,
        baselineOriginYEm: shape.baselineOriginYEm,
        fontAscentEm: shape.fontAscentEm,
        fontDescentEm: shape.fontDescentEm,
        isColorGlyph: true,
      };
      if (cache.size >= 24) {
        const oldestKey = cache.keys().next().value;
        const oldest = cache.get(oldestKey);
        gl.deleteTexture(oldest.webglTexture);
        cache.delete(oldestKey);
      }
      cache.set(key, blurred);
      return blurred;
    }

    function getDilatedShape(shape, radiusRaw) {
      const radius = Math.max(0, radiusRaw);
      if (!(radius > 0)) return shape;
      let cache = shapeDilateCache.get(shape);
      if (!cache) {
        cache = new Map();
        shapeDilateCache.set(shape, cache);
      }
      const key = String(Math.round(radius * 4) / 4);
      const cached = cache.get(key);
      if (cached) return cached;
      const pad = Math.ceil(radius) + 2;
      const fullOutputW = shape.canvas.width + pad * 2;
      const fullOutputH = shape.canvas.height + pad * 2;
      const textureScale = Math.min(
        1,
        maxSide / fullOutputW,
        maxSide / fullOutputH
      );
      const outputW = Math.max(1, Math.ceil(fullOutputW * textureScale));
      const outputH = Math.max(1, Math.ceil(fullOutputH * textureScale));
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        outputW,
        outputH,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const previousFramebuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING);
      const previousViewport = gl.getParameter(gl.VIEWPORT);
      const blendEnabled = gl.isEnabled(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, imageBlurFramebuffer);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        texture,
        0
      );
      gl.viewport(0, 0, outputW, outputH);
      gl.disable(gl.BLEND);
      gl.useProgram(shapeDilateProgram);
      gl.bindVertexArray(quadVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, getGlyphTexture(shape));
      gl.uniform1i(shapeDilateUniforms.u_tex, 0);
      gl.uniform2f(
        shapeDilateUniforms.u_sourceSize,
        shape.canvas.width,
        shape.canvas.height
      );
      gl.uniform2f(shapeDilateUniforms.u_outputSize, outputW, outputH);
      gl.uniform2f(
        shapeDilateUniforms.u_pad,
        pad * textureScale,
        pad * textureScale
      );
      gl.uniform1f(shapeDilateUniforms.u_scale, textureScale);
      gl.uniform1f(shapeDilateUniforms.u_radius, radius * textureScale);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, previousFramebuffer);
      gl.viewport(
        previousViewport[0],
        previousViewport[1],
        previousViewport[2],
        previousViewport[3]
      );
      if (blendEnabled) gl.enable(gl.BLEND);
      else gl.disable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.blendEquation(gl.FUNC_ADD);
      const dilated = {
        canvas: { width: fullOutputW, height: fullOutputH },
        webglTexture: texture,
        offsetX: -pad,
        offsetY: -pad,
        advance: shape.advance,
        baselineOriginXEm: shape.baselineOriginXEm,
        baselineOriginYEm: shape.baselineOriginYEm,
        fontAscentEm: shape.fontAscentEm,
        fontDescentEm: shape.fontDescentEm,
        isColorGlyph: false,
      };
      if (cache.size >= 16) {
        const oldestKey = cache.keys().next().value;
        const oldest = cache.get(oldestKey);
        gl.deleteTexture(oldest.webglTexture);
        cache.delete(oldestKey);
      }
      cache.set(key, dilated);
      return dilated;
    }

    function getMaskPatternTexture(maskTexture) {
      let entry = maskPatternTextures.get(maskTexture.cacheKey);
      if (entry && entry.canvas === maskTexture.canvas) return entry.texture;
      if (maskPatternTextures.size >= 64 && !entry) {
        const oldestKey = maskPatternTextures.keys().next().value;
        const oldest = maskPatternTextures.get(oldestKey);
        gl.deleteTexture(oldest.texture);
        maskPatternTextures.delete(oldestKey);
      }
      const texture = (entry && entry.texture) || gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        maskTexture.canvas
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      maskPatternTextures.set(maskTexture.cacheKey, {
        texture,
        canvas: maskTexture.canvas,
      });
      return texture;
    }

    return {
      gl,
      canvas,
      quadVao,
      maxSide,
      renderRatio: 1,
      offX: 0,
      offY: 0,
      fx: null,
      fxX: 0,
      fxY: 0,
      fxW: 1,
      fxH: 1,
      fxShape: null,
      effectProgram,
      effectUniforms,
      effectFramebuffer: null,
      effectTexture: null,
      effectW: 0,
      effectH: 0,
      effectActive: false,
      effectBlendMax: false,
      glyphProgram,
      solidProgram,
      roundRectProgram,
      borderedRoundRectProgram,
      maskWipeProgram,
      glyphUniforms,
      solidUniforms,
      roundRectUniforms,
      borderedRoundRectUniforms,
      maskWipeUniforms,
      getGlyphTexture,
      evictGlyphTexture,
      getMaskPatternTexture,
      getBlurredShape,
      getDilatedShape,
    };
  }

  const maxOutputSide = 16384;
  const maxOutputPixels = 16777216;

  function maxRenderSide(comp) {
    const side = Math.min(comp.maxSide, maxOutputSide);
    const rendererMax = refreshRendererMaxTextureSize();
    return rendererMax > 0 ? Math.min(side, rendererMax) : side;
  }

  function fitRenderScale(comp, docW, docH) {
    const side = maxRenderSide(comp);
    const fit = Math.min(
      destScale,
      side / docW,
      side / docH,
      Math.sqrt(maxOutputPixels / (docW * docH))
    );
    return fit > 0 && fit < destScale ? fit : destScale;
  }

  function getGLCompositor() {
    if (glCompositorFailed) return null;
    if (glCompositorInstance) return glCompositorInstance;
    const startTime = perfStart();
    try {
      glCompositorInstance = createGLCompositor();
    } catch (e) {
      glCompositorInstance = null;
    }
    if (!glCompositorInstance) glCompositorFailed = true;
    perfEnd("gl.compositor.create", startTime);
    return glCompositorInstance;
  }

  function hexToRgbaArray(color, alpha) {
    let r = 0,
      g = 0,
      b = 0,
      a = alpha == null ? 1 : alpha;
    if (typeof color === "string" && color[0] === "#") {
      const hex = color.slice(1);
      if (hex.length === 3) {
        r = parseInt(hex[0] + hex[0], 16) / 255;
        g = parseInt(hex[1] + hex[1], 16) / 255;
        b = parseInt(hex[2] + hex[2], 16) / 255;
      } else if (hex.length === 6 || hex.length === 8) {
        r = parseInt(hex.slice(0, 2), 16) / 255;
        g = parseInt(hex.slice(2, 4), 16) / 255;
        b = parseInt(hex.slice(4, 6), 16) / 255;
        if (hex.length === 8) a *= parseInt(hex.slice(6, 8), 16) / 255;
      }
    } else if (typeof color === "string") {
      const m = color.match(/rgba?\(([^)]+)\)/);
      if (m) {
        const parts = m[1].split(",").map((s) => parseFloat(s));
        r = (parts[0] || 0) / 255;
        g = (parts[1] || 0) / 255;
        b = (parts[2] || 0) / 255;
        if (parts.length > 3) a *= parts[3];
      }
    }
    return [r * a, g * a, b * a, a];
  }

  const emptyPerspectivePlanes = [];
  const quadPerspectiveRects = new Float32Array(16);
  const quadPerspectiveTransforms = new Float32Array(16);

  function drawGLQuad(
    comp,
    program,
    uniforms,
    originX,
    originY,
    w,
    h,
    pivotX,
    pivotY,
    rotation,
    scale,
    scaleX,
    scaleY
  ) {
    const gl = comp.gl;
    const ratio = comp.renderRatio;
    originX -= comp.offX;
    originY -= comp.offY;
    gl.useProgram(program);
    gl.bindVertexArray(comp.quadVao);
    gl.uniform2f(
      uniforms.u_canvasSize,
      gl.drawingBufferWidth,
      gl.drawingBufferHeight
    );
    gl.uniform2f(uniforms.u_origin, originX * ratio, originY * ratio);
    gl.uniform2f(
      uniforms.u_size,
      w * ratio * (scaleX || 1),
      h * ratio * (scaleY || 1)
    );
    gl.uniform2f(uniforms.u_pivot, pivotX * ratio, pivotY * ratio);
    gl.uniform1f(uniforms.u_rotation, rotation || 0);
    gl.uniform1f(uniforms.u_scale, scale == null ? 1 : scale);
    gl.uniform2f(
      uniforms.u_globalScale,
      comp.globalScaleX || 1,
      comp.globalScaleY || 1
    );
    const perspectivePlanes = comp.perspectivePlanes || emptyPerspectivePlanes;
    const perspectiveRects = quadPerspectiveRects;
    const perspectiveTransforms = quadPerspectiveTransforms;
    const perspectiveCount = Math.min(4, perspectivePlanes.length);
    if (perspectiveCount) {
      perspectiveRects.fill(0);
      perspectiveTransforms.fill(0);
    }
    for (let i = 0; i < perspectiveCount; i++) {
      const plane = perspectivePlanes[i];
      perspectiveRects[i * 4] = (plane.minX - comp.offX) * ratio;
      perspectiveRects[i * 4 + 1] = (plane.minY - comp.offY) * ratio;
      perspectiveRects[i * 4 + 2] = (plane.maxX - plane.minX) * ratio;
      perspectiveRects[i * 4 + 3] = (plane.maxY - plane.minY) * ratio;
      perspectiveTransforms[i * 4] = clampRange(
        plane.perspective.scaleStrength,
        0,
        0.85
      );
      perspectiveTransforms[i * 4 + 1] =
        plane.perspective.x * destScale * ratio;
      perspectiveTransforms[i * 4 + 2] =
        -plane.perspective.y * destScale * ratio;
      perspectiveTransforms[i * 4 + 3] =
        (-plane.perspective.rotation * Math.PI) / 180;
    }
    gl.uniform1i(uniforms.u_perspectiveCount, perspectiveCount);
    gl.uniform4fv(uniforms["u_perspectiveRect[0]"], perspectiveRects);
    gl.uniform4fv(uniforms["u_perspectiveTransform[0]"], perspectiveTransforms);
    const bounds = comp.bounds;
    if (bounds) {
      const quadRotation = rotation || 0;
      const quadScale = scale == null ? 1 : scale;
      const cos = Math.cos(quadRotation);
      const sin = Math.sin(quadRotation);
      for (let corner = 0; corner < 4; corner++) {
        const relX = (corner & 1 ? w * (scaleX || 1) : 0) - pivotX;
        const relY = (corner & 2 ? h * (scaleY || 1) : 0) - pivotY;
        let x = originX + pivotX + (relX * cos - relY * sin) * quadScale;
        let y = originY + pivotY + (relX * sin + relY * cos) * quadScale;
        for (let i = 0; i < perspectiveCount; i++) {
          const plane = perspectivePlanes[i];
          const rectX = plane.minX - comp.offX;
          const rectY = plane.minY - comp.offY;
          const rectW = plane.maxX - plane.minX;
          const rectH = plane.maxY - plane.minY;
          let qx = (x - rectX) / rectW;
          let qy = (y - rectY) / rectH;
          if (qx < -0.02 || qx > 1.02 || qy < -0.02 || qy > 1.02) continue;
          qx -= 0.5;
          qy -= 0.5;
          const planeRotation = (-plane.perspective.rotation * Math.PI) / 180;
          const planeCos = Math.cos(planeRotation);
          const planeSin = Math.sin(planeRotation);
          const rotatedX =
            qx * planeCos -
            qy * planeSin +
            0.5 +
            (plane.perspective.x * destScale) / rectW;
          const rotatedY =
            qx * planeSin +
            qy * planeCos +
            0.5 -
            (plane.perspective.y * destScale) / rectH;
          const depth = clampRange(plane.perspective.scaleStrength, 0, 0.85);
          const denominator = 1 + depth * rotatedX;
          if (denominator <= 0.02) continue;
          x = rectX + (rotatedX / denominator) * rectW;
          y = rectY + ((rotatedY + depth * rotatedX) / denominator) * rectH;
        }
        if (x < bounds.minX) bounds.minX = x;
        if (x > bounds.maxX) bounds.maxX = x;
        if (y < bounds.minY) bounds.minY = y;
        if (y > bounds.maxY) bounds.maxY = y;
      }
    }
  }

  function setFxUniforms(comp, uni, quadX, quadY, quadW, quadH) {
    const gl = comp.gl;
    const fx = comp.fx;
    if (!fx) {
      if (uni.fxActive !== false) {
        gl.uniform1i(uni.u_fx, 0);
        uni.fxActive = false;
      }
      return;
    }
    uni.fxActive = true;
    gl.uniform1i(uni.u_fx, fx.mask);
    gl.uniform2f(uni.u_fxA, quadW / comp.fxW, quadH / comp.fxH);
    gl.uniform2f(
      uni.u_fxB,
      (quadX - comp.fxX) / comp.fxW,
      (quadY - comp.fxY) / comp.fxH
    );
    gl.uniform2f(uni.u_fxSkin, comp.fxW / destScale, comp.fxH / destScale);
    gl.uniform4f(uni.u_fxGeo, fx.mosaic, fx.pixelate, fx.whirl, fx.fisheye);
    gl.uniform4f(uni.u_fxCol, fx.hue, fx.brightness, fx.saturation, fx.opaque);
    gl.uniform3f(uni.u_fxRgb, fx.red, fx.green, fx.blue);
  }

  function useItemFx(comp, item) {
    const fx = item.fx;
    comp.fx = fx;
    comp.perspectivePlanes = item.perspectivePlanes || null;
    if (!fx) return;
    comp.fxX = item.drawXPx;
    comp.fxY = item.drawYPx;
    comp.fxW = item.shape.canvas.width;
    comp.fxH = item.shape.canvas.height;
    comp.fxShape = item.shape;
  }

  function glDrawLineSegment(comp, x1, x2, y, lineWidth, color, alpha) {
    if (!comp.fx) {
      glDrawSolidRect(comp, (x1 + x2) / 2, y, x2 - x1, lineWidth, color, alpha);
      return;
    }
    const gl = comp.gl;
    const uni = comp.glyphUniforms;
    const w = comp.fxW;
    const h = comp.fxH;
    drawGLQuad(
      comp,
      comp.glyphProgram,
      uni,
      comp.fxX,
      comp.fxY,
      w,
      h,
      w / 2,
      h / 2,
      0,
      1
    );
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, comp.getGlyphTexture(comp.fxShape));
    gl.uniform1i(uni.u_tex, 0);
    gl.uniform1f(uni.u_alpha, alpha == null ? 1 : alpha);
    gl.uniform1i(uni.u_mode, 3);
    gl.uniform4fv(uni.u_tint, hexToRgbaArray(color, 1));
    gl.uniform4f(
      uni.u_fxRect,
      (x1 - comp.fxX) / w,
      (y - lineWidth / 2 - comp.fxY) / h,
      (x2 - comp.fxX) / w,
      (y + lineWidth / 2 - comp.fxY) / h
    );
    setFxUniforms(comp, uni, comp.fxX, comp.fxY, w, h);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function glDrawGlyph(
    comp,
    shape,
    drawX,
    drawY,
    tintColor,
    alpha,
    rotationRad,
    scaleAmt,
    gradient,
    gradSpan,
    passthrough,
    pivotOverrideX,
    pivotOverrideY,
    scaleX,
    scaleY
  ) {
    const gl = comp.gl;
    const w = shape.canvas.width;
    const h = shape.canvas.height;
    const uni = comp.glyphUniforms;
    const pivotX = pivotOverrideX != null ? pivotOverrideX - drawX : w / 2;
    const pivotY = pivotOverrideY != null ? pivotOverrideY - drawY : h / 2;
    drawGLQuad(
      comp,
      comp.glyphProgram,
      uni,
      drawX,
      drawY,
      w,
      h,
      pivotX,
      pivotY,
      rotationRad,
      scaleAmt,
      scaleX,
      scaleY
    );
    const forceUpload = false;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, comp.getGlyphTexture(shape, forceUpload));
    gl.uniform1i(uni.u_tex, 0);
    gl.uniform1f(uni.u_alpha, alpha);
    gl.uniform1f(uni.u_dither, shape.isBlurredTexture ? 1 / 255 : 0);
    setFxUniforms(comp, uni, drawX, drawY, w, h);

    if (passthrough) {
      gl.uniform1i(uni.u_mode, 2);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return;
    }

    if (gradient && gradSpan) {
      gl.uniform1i(uni.u_mode, 1);
      const colors = gradient.colors;
      const flat = new Float32Array(8 * 4);
      for (let i = 0; i < Math.min(colors.length, 8); i++) {
        const c = hexToRgbaArray(colors[i], 1);
        flat[i * 4] = c[0];
        flat[i * 4 + 1] = c[1];
        flat[i * 4 + 2] = c[2];
        flat[i * 4 + 3] = c[3];
      }
      gl.uniform4fv(uni.u_gradStopsBase, flat);
      gl.uniform1i(uni.u_gradCount, Math.max(1, Math.min(colors.length, 8)));
      gl.uniform2f(uni.u_gradLocalOrigin, drawX, drawY);
      gl.uniform2f(uni.u_gradGlyphSize, w, h);

      const type = gradient.type || "linear";
      const spanW = gradSpan.spanW;
      const spanH = gradSpan.spanH;
      const cx = drawX + spanW / 2 - (gradSpan.localOffsetXPx || 0);
      const cy = drawY + spanH / 2 - (gradSpan.localOffsetYPx || 0);
      if (type === "radial") {
        gl.uniform1i(uni.u_gradType, 1);
        gl.uniform2f(uni.u_gradCenter, cx, cy);
        gl.uniform1f(
          uni.u_gradRadius,
          Math.max(1, Math.sqrt(spanW * spanW + spanH * spanH) / 2)
        );
      } else if (type === "conic") {
        gl.uniform1i(uni.u_gradType, 2);
        gl.uniform2f(uni.u_gradCenter, cx, cy);
        gl.uniform1f(
          uni.u_gradStartAngle,
          ((gradient.angle || 0) * Math.PI) / 180
        );
      } else {
        gl.uniform1i(uni.u_gradType, 0);
        const angleRad = ((gradient.angle || 0) * Math.PI) / 180;
        const dx = Math.cos(angleRad);
        const dy = Math.sin(angleRad);
        const halfW = spanW / 2;
        const halfH = spanH / 2;
        const half = Math.abs(dx) * halfW + Math.abs(dy) * halfH;
        gl.uniform2f(uni.u_gradAxis0, cx - dx * half, cy - dy * half);
        gl.uniform2f(uni.u_gradAxis1, cx + dx * half, cy + dy * half);
      }
    } else {
      gl.uniform1i(uni.u_mode, 0);
      gl.uniform4fv(uni.u_tint, hexToRgbaArray(tintColor, 1));
    }

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function beginEffectLayer(comp, width, height) {
    const gl = comp.gl;
    if (!comp.effectFramebuffer) {
      comp.effectFramebuffer = gl.createFramebuffer();
      comp.effectTexture = gl.createTexture();
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, comp.effectTexture);
    if (comp.effectW !== width || comp.effectH !== height) {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        width,
        height,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      comp.effectW = width;
      comp.effectH = height;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, comp.effectFramebuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      comp.effectTexture,
      0
    );
    gl.bindTexture(gl.TEXTURE_2D, null);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return false;
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendEquation(gl.FUNC_ADD);
    comp.effectActive = true;
    comp.effectBlendMax = false;
    return true;
  }

  function endEffectLayer(comp, buffered) {
    if (!buffered) return;
    const gl = comp.gl;
    comp.effectActive = false;
    comp.effectBlendMax = false;
    gl.blendEquation(gl.FUNC_ADD);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const savedBounds = comp.bounds;
    const savedPerspectivePlanes = comp.perspectivePlanes;
    comp.bounds = null;
    comp.perspectivePlanes = null;
    const ratio = comp.renderRatio;
    drawGLQuad(
      comp,
      comp.effectProgram,
      comp.effectUniforms,
      comp.offX,
      comp.offY,
      comp.effectW / ratio,
      comp.effectH / ratio,
      0,
      0,
      0,
      1
    );
    comp.bounds = savedBounds;
    comp.perspectivePlanes = savedPerspectivePlanes;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, comp.effectTexture);
    gl.uniform1i(comp.effectUniforms.u_tex, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  function setEffectBlend(comp, alpha) {
    if (!comp.effectActive) return;
    const useMax = alpha < 0.999;
    if (comp.effectBlendMax === useMax) return;
    comp.effectBlendMax = useMax;
    comp.gl.blendEquation(useMax ? comp.gl.MAX : comp.gl.FUNC_ADD);
  }

  function effectLayerAlpha(settings, opAlpha) {
    return (
      opAlpha * clampPercentToUnit(Scratch.Cast.toNumber(settings.opacity))
    );
  }

  function drawEffectLayer(
    comp,
    items,
    start,
    end,
    key,
    pixelW,
    pixelH,
    drawItem
  ) {
    let count = 0;
    let translucent = false;
    for (let i = start; i < end; i++) {
      const settings = items[i][key];
      if (!settings) continue;
      count++;
      if (effectLayerAlpha(settings, items[i].opAlpha) < 0.999)
        translucent = true;
    }
    if (!count) return;
    const buffered = translucent && beginEffectLayer(comp, pixelW, pixelH);
    for (let i = start; i < end; i++) {
      if (items[i][key]) drawItem(items[i]);
    }
    endEffectLayer(comp, buffered);
  }

  function drawGlyphShadow(
    comp,
    shape,
    shadowSettings,
    drawXPx,
    drawYPx,
    opAlpha,
    rotationRad,
    scaleAmt,
    scaleX,
    scaleY,
    extraBlurPx
  ) {
    const shadowBlurPx =
      Math.max(0, Scratch.Cast.toNumber(shadowSettings.blur)) * destScale;
    const shadowOffsetXPx =
      Scratch.Cast.toNumber(shadowSettings.offsetX) * destScale;
    const shadowOffsetYPx =
      Scratch.Cast.toNumber(shadowSettings.offsetY) * destScale;
    const shadowAlpha =
      opAlpha *
      clampPercentToUnit(Scratch.Cast.toNumber(shadowSettings.opacity));
    setEffectBlend(comp, shadowAlpha);
    const blurRadius = shadowBlurPx + Math.max(0, extraBlurPx || 0);
    const shadowBitmap =
      blurRadius > 0 ? comp.getBlurredShape(shape, blurRadius) : shape;
    const blurOffsetX = shadowBitmap.offsetX || 0;
    const blurOffsetY = shadowBitmap.offsetY || 0;
    glDrawGlyph(
      comp,
      shadowBitmap,
      drawXPx + blurOffsetX * scaleX + shadowOffsetXPx,
      drawYPx + blurOffsetY * scaleY + shadowOffsetYPx,
      shadowSettings.color,
      shadowAlpha,
      rotationRad,
      scaleAmt,
      null,
      null,
      false,
      drawXPx + shape.canvas.width / 2,
      drawYPx + shape.canvas.height / 2,
      scaleX,
      scaleY
    );
  }

  function drawGlyphBorder(
    comp,
    shape,
    borderSettings,
    drawXPx,
    drawYPx,
    opAlpha,
    rotationRad,
    scaleAmt,
    hasRotation,
    hasScale,
    scaleX,
    scaleY,
    extraBlurPx
  ) {
    const borderAlpha =
      opAlpha *
      clampPercentToUnit(Scratch.Cast.toNumber(borderSettings.opacity));
    const borderSize =
      Math.max(0, Scratch.Cast.toNumber(borderSettings.size)) * destScale;
    const borderShape = comp.getDilatedShape(shape, borderSize) || shape;
    let borderDrawX = drawXPx + (borderShape.offsetX || 0) * scaleX;
    let borderDrawY = drawYPx + (borderShape.offsetY || 0) * scaleY;
    let bitmap = borderShape;
    if (extraBlurPx > 0) {
      const blurred = comp.getBlurredShape(borderShape, extraBlurPx);
      if (blurred) {
        bitmap = blurred;
        borderDrawX += blurred.offsetX * scaleX;
        borderDrawY += blurred.offsetY * scaleY;
      }
    }
    setEffectBlend(comp, borderAlpha);
    glDrawGlyph(
      comp,
      bitmap,
      borderDrawX,
      borderDrawY,
      borderSettings.color,
      borderAlpha,
      rotationRad,
      scaleAmt,
      null,
      null,
      false,
      null,
      null,
      scaleX,
      scaleY
    );
  }

  function glDrawSolidRect(comp, cx, cy, w, h, color, alpha) {
    const gl = comp.gl;
    const uni = comp.solidUniforms;
    drawGLQuad(
      comp,
      comp.solidProgram,
      uni,
      cx - w / 2,
      cy - h / 2,
      w,
      h,
      0,
      0,
      0,
      1
    );
    const c = hexToRgbaArray(color, alpha == null ? 1 : alpha);
    gl.uniform4f(uni.u_color, c[0], c[1], c[2], c[3]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function glDrawRoundRect(comp, cx, cy, w, h, radius, color, alpha) {
    const gl = comp.gl;
    const uni = comp.roundRectUniforms;
    drawGLQuad(
      comp,
      comp.roundRectProgram,
      uni,
      cx - w / 2,
      cy - h / 2,
      w,
      h,
      0,
      0,
      0,
      1
    );
    gl.uniform1f(uni.u_radius, radius * comp.renderRatio);
    const c = hexToRgbaArray(color, alpha == null ? 1 : alpha);
    gl.uniform4f(uni.u_color, c[0], c[1], c[2], c[3]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function glDrawBorderedRoundRect(
    comp,
    cx,
    cy,
    borderWidth,
    borderHeight,
    outerRadius,
    borderInset,
    innerRadius,
    fillColor,
    fillAlpha,
    borderColor,
    borderAlpha
  ) {
    const gl = comp.gl;
    const uni = comp.borderedRoundRectUniforms;
    drawGLQuad(
      comp,
      comp.borderedRoundRectProgram,
      uni,
      cx - borderWidth / 2,
      cy - borderHeight / 2,
      borderWidth,
      borderHeight,
      0,
      0,
      0,
      1
    );
    gl.uniform1f(uni.u_outerRadius, outerRadius * comp.renderRatio);
    gl.uniform1f(uni.u_borderInset, borderInset * comp.renderRatio);
    gl.uniform1f(uni.u_innerRadius, innerRadius * comp.renderRatio);
    const fc = hexToRgbaArray(fillColor, fillAlpha == null ? 1 : fillAlpha);
    gl.uniform4f(uni.u_fillColor, fc[0], fc[1], fc[2], fc[3]);
    const bc = hexToRgbaArray(
      borderColor,
      borderAlpha == null ? 1 : borderAlpha
    );
    gl.uniform4f(uni.u_borderColor, bc[0], bc[1], bc[2], bc[3]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function glDrawMaskWipe(
    comp,
    shape,
    drawX,
    drawY,
    maskTexture,
    matrixValues,
    wipeInfo,
    baseColor,
    alpha,
    maskOpacity,
    rotationRad,
    scaleAmt,
    wipeOriginPx,
    patternWrap,
    scaleX,
    scaleY,
    useGlyphColor
  ) {
    const gl = comp.gl;
    const w = shape.canvas.width;
    const h = shape.canvas.height;
    const uni = comp.maskWipeUniforms;
    drawGLQuad(
      comp,
      comp.maskWipeProgram,
      uni,
      drawX,
      drawY,
      w,
      h,
      w / 2,
      h / 2,
      rotationRad,
      scaleAmt,
      scaleX,
      scaleY
    );
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, comp.getGlyphTexture(shape));
    gl.uniform1i(uni.u_glyphTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, comp.getMaskPatternTexture(maskTexture));
    gl.uniform1i(uni.u_patternTex, 1);
    gl.uniformMatrix3fv(uni.u_patternMatrix, false, matrixValues);
    gl.uniform2f(uni.u_texSizePx, w, h);
    const wrap = patternWrap || maskTilingModes[maskTilingDefault];
    gl.uniform2i(uni.u_patternWrap, wrap[0], wrap[1]);
    gl.uniform1f(uni.u_alpha, alpha);
    gl.uniform4fv(uni.u_baseColor, hexToRgbaArray(baseColor, 1));
    gl.uniform1f(uni.u_maskOpacity, maskOpacity);
    gl.uniform1i(uni.u_useGlyphColor, useGlyphColor ? 1 : 0);
    setFxUniforms(comp, uni, drawX, drawY, w, h);
    if (wipeInfo) {
      gl.uniform1i(uni.u_hasWipe, 1);
      gl.uniform1i(uni.u_wipeInvert, wipeInfo.invert ? 1 : 0);
      gl.uniform2f(uni.u_wipeAxis, wipeInfo.axisX, wipeInfo.axisY);
      gl.uniform1f(uni.u_wipeStart, wipeInfo.start);
      gl.uniform1f(uni.u_wipeEnd, wipeInfo.end);
      gl.uniform2f(
        uni.u_wipeOriginPx,
        wipeOriginPx ? wipeOriginPx[0] : 0,
        wipeOriginPx ? wipeOriginPx[1] : 0
      );
    } else {
      gl.uniform1i(uni.u_hasWipe, 0);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function domMatrixToGl3x3(matrix, texW, texH) {
    const inv = matrix.inverse();
    return new Float32Array([
      inv.a / texW,
      inv.b / texH,
      0,
      inv.c / texW,
      inv.d / texH,
      0,
      inv.e / texW,
      inv.f / texH,
      1,
    ]);
  }
  const stageMaskIdentityTransform = {
    x: 0,
    y: 0,
    direction: 90,
    scaleX: 100,
    scaleY: 100,
  };

  function buildStageMaskMatrix(
    mask,
    texture,
    zoom,
    rotation,
    drawXPx,
    drawYPx,
    glyphW,
    glyphH,
    glyphRotationRad,
    glyphScale,
    docOriginX,
    docOriginY,
    stageWidth,
    stageHeight,
    stageTransform,
    placement
  ) {
    const t = stageTransform || stageMaskIdentityTransform;
    const spriteScaleX = t.scaleX / 100;
    const spriteScaleY = t.scaleY / 100;
    const safeGlyphScale = Math.abs(glyphScale) > 1e-6 ? glyphScale : 1;
    const pivotX = glyphW / 2;
    const pivotY = glyphH / 2;
    const matrix = new DOMMatrix();
    matrix.translateSelf(pivotX, pivotY);
    matrix.scaleSelf(1 / safeGlyphScale, 1 / safeGlyphScale);
    matrix.rotateSelf((-glyphRotationRad * 180) / Math.PI);
    matrix.translateSelf(-(drawXPx + pivotX), -(drawYPx + pivotY));
    matrix.scaleSelf(destScale, destScale);
    matrix.translateSelf(docOriginX, docOriginY);
    matrix.scaleSelf(1 / spriteScaleX, 1 / spriteScaleY);
    matrix.rotateSelf(90 - t.direction);
    matrix.translateSelf(-t.x, t.y);
    matrix.translateSelf(mask.x || 0, -(mask.y || 0));
    if (rotation !== 0) matrix.rotateSelf(rotation);
    if (placement) {
      matrix.scaleSelf(zoom, zoom);
      matrix.translateSelf(-placement.centerX, -placement.centerY);
      matrix.scaleSelf(
        placement.width / texture.width,
        placement.height / texture.height
      );
    } else {
      matrix.scaleSelf(
        (zoom * stageWidth) / texture.width,
        (zoom * stageHeight) / texture.height
      );
      matrix.translateSelf(-texture.width / 2, -texture.height / 2);
    }
    return matrix;
  }

  function buildSpriteMaskMatrix(
    mask,
    texture,
    zoom,
    rotation,
    drawXPx,
    drawYPx,
    glyphW,
    glyphH,
    glyphRotationRad,
    glyphScale,
    docOriginX,
    docOriginY,
    spriteWidth,
    spriteHeight
  ) {
    const safeGlyphScale = Math.abs(glyphScale) > 1e-6 ? glyphScale : 1;
    const pivotX = glyphW / 2;
    const pivotY = glyphH / 2;
    const matrix = new DOMMatrix();
    matrix.translateSelf(pivotX, pivotY);
    matrix.scaleSelf(1 / safeGlyphScale, 1 / safeGlyphScale);
    matrix.rotateSelf((-glyphRotationRad * 180) / Math.PI);
    matrix.translateSelf(-(drawXPx + pivotX), -(drawYPx + pivotY));
    matrix.scaleSelf(destScale, destScale);
    matrix.translateSelf(docOriginX, docOriginY);
    matrix.translateSelf(mask.x || 0, -(mask.y || 0));
    if (rotation !== 0) matrix.rotateSelf(rotation);
    matrix.scaleSelf(
      (zoom * spriteWidth) / texture.width,
      (zoom * spriteHeight) / texture.height
    );
    matrix.translateSelf(-texture.width / 2, -texture.height / 2);
    return matrix;
  }

  function getLayeredPaintOps(state, paintOps) {
    if (state.layeredPaintOpsSource === paintOps && state.layeredPaintOps)
      return state.layeredPaintOps;
    let hasLayers = false;
    for (let i = 0; i < paintOps.length; i++) {
      if (paintOps[i].layer) {
        hasLayers = true;
        break;
      }
    }
    const ordered = hasLayers
      ? paintOps.slice().sort((a, b) => a.layer - b.layer)
      : paintOps;
    state.layeredPaintOpsSource = paintOps;
    state.layeredPaintOps = ordered;
    return ordered;
  }

  function compositeGlyphsToCanvasWebGL2(
    state,
    paintOps,
    docW,
    docH,
    textWidth,
    textHeight,
    textBoxOffsetX,
    originX,
    originY,
    cull,
    maskStage,
    spriteAnchorY
  ) {
    const comp = getGLCompositor();
    if (!comp) return null;
    const gl = comp.gl;
    if (gl.isContextLost()) {
      glCompositorInstance = null;
      glCompositorFailed = true;
      return null;
    }

    const regionX = cull ? cull.x0 : 0;
    const regionY = cull ? cull.y0 : 0;
    const scaleX = 1;
    const scaleY = 1;
    const regionW = cull ? cull.x1 - cull.x0 : docW * scaleX;
    const regionH = cull ? cull.y1 - cull.y0 : docH * scaleY;
    comp.offX = regionX * destScale;
    comp.offY = regionY * destScale;
    comp.globalScaleX = scaleX;
    comp.globalScaleY = scaleY;
    const renderScale = fitRenderScale(comp, regionW, regionH);
    comp.renderRatio = renderScale / destScale;
    const pixelW = Math.max(1, Math.ceil(regionW * renderScale - 1e-6));
    const pixelH = Math.max(1, Math.ceil(regionH * renderScale - 1e-6));
    if (comp.canvas.width !== pixelW || comp.canvas.height !== pixelH) {
      comp.canvas.width = pixelW;
      comp.canvas.height = pixelH;
    }
    gl.viewport(0, 0, pixelW, pixelH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.blendEquation(gl.FUNC_ADD);
    comp.effectActive = false;
    comp.effectBlendMax = false;
    comp.fx = null;
    comp.perspectivePlanes = null;
    comp.bounds = {
      minX: Infinity,
      minY: Infinity,
      maxX: -Infinity,
      maxY: -Infinity,
    };

    const background = state.textBackground;
    const backgroundBorderSize = background.enabled
      ? Math.max(0, Scratch.Cast.toNumber(state.textBackgroundBorder.size)) *
        destScale
      : 0;
    if (background.enabled) {
      const padding =
        Math.max(0, Scratch.Cast.toNumber(background.padding)) * destScale;
      const width = textWidth * destScale + padding * 2;
      const height = textHeight * destScale + padding * 2;
      const x = (originX + textBoxOffsetX) * destScale - width / 2;
      const y = originY * destScale - height / 2;
      const rawRadius =
        Math.max(0, Scratch.Cast.toNumber(background.radius)) * destScale;
      const radius = Math.min(rawRadius, width / 2, height / 2);
      const borderRoundness = clampPercentToUnit(
        Scratch.Cast.toNumber(state.textBackgroundBorder.roundness)
      );
      if (backgroundBorderSize > 0) {
        const borderWidth = width + backgroundBorderSize * 2;
        const borderHeight = height + backgroundBorderSize * 2;
        const borderRadius = Math.min(
          rawRadius + backgroundBorderSize * borderRoundness,
          borderWidth / 2,
          borderHeight / 2
        );
        const opacity = clampPercentToUnit(
          Scratch.Cast.toNumber(background.opacity)
        );
        glDrawBorderedRoundRect(
          comp,
          x + width / 2,
          y + height / 2,
          borderWidth,
          borderHeight,
          borderRadius,
          backgroundBorderSize,
          radius,
          background.color,
          opacity,
          state.textBackgroundBorder.color,
          1
        );
      } else {
        const opacity = clampPercentToUnit(
          Scratch.Cast.toNumber(background.opacity)
        );
        glDrawRoundRect(
          comp,
          x + width / 2,
          y + height / 2,
          width,
          height,
          radius,
          background.color,
          opacity
        );
      }
    }

    const maskSpansByIndex = getSeamlessMaskSpans(
      state,
      paintOps,
      state.layoutKey + "\u0003" + docW + "\u0003" + docH
    );
    const gradientSpansByIndex = getGradientSpans(
      state,
      paintOps,
      state.layoutKey + "\u0003" + docW + "\u0003" + docH
    );

    const drawOrder = getLayeredPaintOps(state, paintOps);
    const prepared = [];
    const perspectiveRegions = new Map();
    for (let i = 0; i < drawOrder.length; i++) {
      const op = drawOrder[i];
      if (op.text === "\u00A0" || op.text === "") continue;
      if (cull && !opMayBeVisible(op, cull)) continue;

      const shape = getGlyphShapeForFontStyle(op.text, op.font);
      const isColorEmoji =
        (shape.isColorGlyph && state.emojiMode === 2) || !!op.image;

      let gradSpan = null;
      if (op.gradient && !isColorEmoji) {
        const span = gradientSpansByIndex.get(op.charIndex);
        if (span) {
          let localOffsetXPx, localOffsetYPx;
          if (span.localOffsetXPx !== undefined) {
            localOffsetXPx = span.localOffsetXPx;
            localOffsetYPx = span.localOffsetYPx;
          } else {
            const advanceCenterXEmForSpan =
              shape.baselineOriginXEm + shape.advance / 2;
            const baselineYFromLineCenterForSpan =
              (shape.fontAscentEm - shape.fontDescentEm) / 2;
            const drawXEmForSpan =
              (op.baseX != null ? op.baseX : op.x) -
              advanceCenterXEmForSpan * (op.dimensionScaleX || 1);
            const drawYEmForSpan =
              (op.baseY != null ? op.baseY : op.y) +
              baselineYFromLineCenterForSpan -
              shape.baselineOriginYEm * (op.dimensionScaleY || 1);
            localOffsetXPx =
              Math.round(drawXEmForSpan * destScale) - span.originX;
            localOffsetYPx =
              Math.round(drawYEmForSpan * destScale) - span.originY;
          }
          gradSpan = {
            spanW: span.spanW,
            spanH: span.spanH,
            localOffsetXPx,
            localOffsetYPx,
          };
        }
      }

      const advanceCenterXEm = shape.baselineOriginXEm + shape.advance / 2;
      const baselineYFromLineCenter =
        (shape.fontAscentEm - shape.fontDescentEm) / 2;
      const drawXEm = op.x - advanceCenterXEm * (op.dimensionScaleX || 1);
      const drawYEm =
        op.y +
        baselineYFromLineCenter -
        shape.baselineOriginYEm * (op.dimensionScaleY || 1);
      const drawXPx = drawXEm * destScale;
      const drawYPx = drawYEm * destScale;

      const perspectiveShadow =
        op.shadow || (state.textShadow.enabled ? state.textShadow : null);
      const perspectiveBorder =
        op.border || (state.textBorder.enabled ? state.textBorder : null);
      const perspectivePadding = Math.max(
        op.blur > 0
          ? (op.blur / 100) * op.font["font-size"] * 0.5 * destScale
          : 0,
        perspectiveShadow
          ? (Math.max(0, perspectiveShadow.blur) * 3 +
              Math.max(
                Math.abs(perspectiveShadow.offsetX),
                Math.abs(perspectiveShadow.offsetY)
              )) *
              destScale +
              2
          : 0,
        perspectiveBorder ? Math.max(0, perspectiveBorder.size) * destScale : 0
      );
      for (const perspective of op.perspectives || []) {
        let region = perspectiveRegions.get(perspective);
        if (!region) {
          region = {
            perspective,
            minX: drawXPx,
            minY: drawYPx,
            maxX: drawXPx + shape.canvas.width,
            maxY: drawYPx + shape.canvas.height,
            padding: perspectivePadding,
          };
          perspectiveRegions.set(perspective, region);
        } else {
          region.minX = Math.min(region.minX, drawXPx);
          region.minY = Math.min(region.minY, drawYPx);
          region.maxX = Math.max(region.maxX, drawXPx + shape.canvas.width);
          region.maxY = Math.max(region.maxY, drawYPx + shape.canvas.height);
          region.padding = Math.max(region.padding, perspectivePadding);
        }
      }

      const hasOpacity = op.opacity != null && op.opacity !== 1;
      const opAlpha = hasOpacity ? op.opacity : 1;
      const hasRotation = !!op.rotation;
      const hasScale = op.scale != null && op.scale !== 1;
      const rotationRad = hasRotation ? (-op.rotation * Math.PI) / 180 : 0;
      const scaleAmt = hasScale ? op.scale : 1;
      const blurPx =
        op.blur > 0
          ? (op.blur / 100) * op.font["font-size"] * 0.5 * destScale
          : 0;

      const charShadow = op.shadow;
      const activeShadow =
        charShadow || (state.textShadow.enabled ? state.textShadow : null);

      const charBorder = op.border;
      const charBorderValid =
        charBorder && Scratch.Cast.toNumber(charBorder.size) > 0;
      const globalBorderValid =
        state.textBorder.enabled &&
        Scratch.Cast.toNumber(state.textBorder.size) > 0;
      const activeBorder = charBorderValid
        ? charBorder
        : globalBorderValid
          ? state.textBorder
          : null;

      prepared.push({
        fx: op.fx || null,
        op,
        shape,
        isColorEmoji,
        gradSpan,
        baselineYFromLineCenter,
        drawXPx,
        drawYPx,
        opAlpha,
        hasRotation,
        hasScale,
        rotationRad,
        scaleAmt,
        blurPx,
        dimensionScaleX: op.dimensionScaleX || 1,
        dimensionScaleY: op.dimensionScaleY || 1,
        shadow: activeShadow,
        border:
          (op.image || !isColorEmoji) && activeBorder ? activeBorder : null,
      });
    }

    for (const region of perspectiveRegions.values()) {
      const regionW = region.maxX - region.minX;
      const regionH = region.maxY - region.minY;
      const angle = (region.perspective.rotation * Math.PI) / 180;
      const rotatedW =
        Math.abs(Math.cos(angle)) * regionW +
        Math.abs(Math.sin(angle)) * regionH;
      const rotatedH =
        Math.abs(Math.cos(angle)) * regionH +
        Math.abs(Math.sin(angle)) * regionW;
      const padX =
        (rotatedW - regionW) / 2 +
        Math.abs(region.perspective.x) * destScale +
        region.padding;
      const padY =
        (rotatedH - regionH) / 2 +
        Math.abs(region.perspective.y) * destScale +
        region.padding;
      region.minX -= padX;
      region.minY -= padY;
      region.maxX += padX;
      region.maxY += padY;
    }
    for (const item of prepared) {
      item.perspectivePlanes = (item.op.perspectives || [])
        .map((perspective) => perspectiveRegions.get(perspective))
        .filter(Boolean)
        .slice(0, 4);
    }

    let groupStart = 0;
    while (groupStart < prepared.length) {
      const groupLayer = prepared[groupStart].op.layer || 0;
      let groupEnd = groupStart + 1;
      while (
        groupEnd < prepared.length &&
        (prepared[groupEnd].op.layer || 0) === groupLayer
      )
        groupEnd++;

      drawEffectLayer(
        comp,
        prepared,
        groupStart,
        groupEnd,
        "shadow",
        pixelW,
        pixelH,
        (item) => {
          useItemFx(comp, item);
          drawGlyphShadow(
            comp,
            item.shape,
            item.shadow,
            item.drawXPx,
            item.drawYPx,
            item.opAlpha,
            item.rotationRad,
            item.scaleAmt,
            item.dimensionScaleX,
            item.dimensionScaleY,
            item.blurPx
          );
          comp.fx = null;
        }
      );
      drawEffectLayer(
        comp,
        prepared,
        groupStart,
        groupEnd,
        "border",
        pixelW,
        pixelH,
        (item) => {
          useItemFx(comp, item);
          drawGlyphBorder(
            comp,
            item.shape,
            item.border,
            item.drawXPx,
            item.drawYPx,
            item.opAlpha,
            item.rotationRad,
            item.scaleAmt,
            item.hasRotation,
            item.hasScale,
            item.dimensionScaleX,
            item.dimensionScaleY,
            item.blurPx
          );
          comp.fx = null;
        }
      );

      for (let i = groupStart; i < groupEnd; i++) {
        const {
          op,
          shape,
          isColorEmoji,
          gradSpan,
          baselineYFromLineCenter,
          drawXPx,
          drawYPx,
          opAlpha,
          hasRotation,
          rotationRad,
          scaleAmt,
          blurPx,
          dimensionScaleX,
          dimensionScaleY,
        } = prepared[i];
        useItemFx(comp, prepared[i]);

        const texture =
          op.mask && !op.gradient && (!isColorEmoji || op.image)
            ? getMaskTexture(op.mask.targetName, op.mask.costumeName)
            : null;
        const useMask = !!texture;
        if (!useMask) {
          if (blurPx > 0 && (op.image || (!op.gradient && !isColorEmoji))) {
            if (op.image) {
              const blurredImage = comp.getBlurredShape(shape, blurPx);
              if (blurredImage) {
                glDrawGlyph(
                  comp,
                  blurredImage,
                  drawXPx + blurredImage.offsetX,
                  drawYPx + blurredImage.offsetY,
                  null,
                  opAlpha,
                  rotationRad,
                  scaleAmt,
                  null,
                  null,
                  true,
                  null,
                  null,
                  dimensionScaleX,
                  dimensionScaleY
                );
              } else {
                glDrawGlyph(
                  comp,
                  shape,
                  drawXPx,
                  drawYPx,
                  null,
                  opAlpha,
                  rotationRad,
                  scaleAmt,
                  null,
                  null,
                  true,
                  null,
                  null,
                  dimensionScaleX,
                  dimensionScaleY
                );
              }
            } else {
              const blurredGlyph = comp.getBlurredShape(shape, blurPx);
              if (blurredGlyph) {
                glDrawGlyph(
                  comp,
                  blurredGlyph,
                  drawXPx + blurredGlyph.offsetX,
                  drawYPx + blurredGlyph.offsetY,
                  op.color,
                  opAlpha,
                  rotationRad,
                  scaleAmt,
                  null,
                  null,
                  false,
                  null,
                  null,
                  dimensionScaleX,
                  dimensionScaleY
                );
              } else {
                glDrawGlyph(
                  comp,
                  shape,
                  drawXPx,
                  drawYPx,
                  op.color,
                  opAlpha,
                  rotationRad,
                  scaleAmt,
                  null,
                  null,
                  false,
                  null,
                  null,
                  dimensionScaleX,
                  dimensionScaleY
                );
              }
            }
          } else {
            glDrawGlyph(
              comp,
              shape,
              drawXPx,
              drawYPx,
              op.color,
              opAlpha,
              rotationRad,
              scaleAmt,
              isColorEmoji ? null : op.gradient,
              gradSpan,
              isColorEmoji,
              null,
              null,
              dimensionScaleX,
              dimensionScaleY
            );
          }
        }

        if (useMask) {
          const maskTexture = texture;
          const maskOpacity = clampPercentToUnit(
            Scratch.Cast.toNumber(
              op.mask.opacity != null ? op.mask.opacity : 100
            )
          );
          if (opAlpha > 0) {
            const span = maskSpansByIndex.get(op.charIndex);
            const zoom = Math.max(
              0.01,
              (Scratch.Cast.toNumber(op.mask.zoom) || 100) / 100
            );
            const rotation = Scratch.Cast.toNumber(op.mask.rotation);
            const mapMaskToStageCoordinates = state.mapMasksToStageCoordinates;
            const seamless = op.mask.seamless !== false;
            let matrix;
            if (
              seamless &&
              mapMaskToStageCoordinates &&
              !(op.perspectives && op.perspectives.length)
            ) {
              const stageWidth =
                runtime.stageWidth > 0 ? runtime.stageWidth : 480;
              const stageHeight =
                runtime.stageHeight > 0 ? runtime.stageHeight : 360;
              matrix = buildStageMaskMatrix(
                op.mask,
                texture,
                zoom,
                rotation,
                drawXPx,
                drawYPx,
                shape.canvas.width,
                shape.canvas.height,
                rotationRad,
                scaleAmt,
                originX,
                spriteAnchorY,
                stageWidth,
                stageHeight,
                maskStage,
                texture.placement
              );
            } else {
              const maskSpaceWidth = seamless ? docW : shape.canvas.width;
              const maskSpaceHeight = seamless ? docH : shape.canvas.height;
              const maskOriginX = seamless
                ? originX
                : (drawXPx + shape.canvas.width / 2) / destScale;
              const maskOriginY = seamless
                ? spriteAnchorY
                : (drawYPx + shape.canvas.height / 2) / destScale;
              matrix = buildSpriteMaskMatrix(
                op.mask,
                texture,
                zoom,
                rotation,
                drawXPx,
                drawYPx,
                shape.canvas.width,
                shape.canvas.height,
                rotationRad,
                scaleAmt,
                maskOriginX,
                maskOriginY,
                maskSpaceWidth,
                maskSpaceHeight
              );
            }
            const glMatrix = domMatrixToGl3x3(
              matrix,
              texture.width,
              texture.height
            );

            const coverage = clampPercentToUnit(
              Scratch.Cast.toNumber(
                op.mask.coverage != null ? op.mask.coverage : 100
              )
            );
            let wipeInfo = null;
            if (coverage > 0 && coverage < 1) {
              const seamless = op.mask.seamless !== false;
              const w = shape.canvas.width;
              const h = shape.canvas.height;
              const localOffsetX =
                seamless && span
                  ? span.localOffsetXPx !== undefined
                    ? span.localOffsetXPx
                    : drawXPx - span.originX
                  : 0;
              const localOffsetY =
                seamless && span
                  ? span.localOffsetYPx !== undefined
                    ? span.localOffsetYPx
                    : drawYPx - span.originY
                  : 0;
              const effSpanW = seamless && span && span.spanW ? span.spanW : w;
              const effSpanH = seamless && span && span.spanH ? span.spanH : h;
              const blurPx =
                Math.max(0, Scratch.Cast.toNumber(op.mask.blur)) * destScale;
              const bandHalf = Math.max(0.5, blurPx / 2);
              const direction = op.mask.direction || wipeDirectionBottomUp;
              const axisIsX =
                direction === wipeDirectionLeftRight ||
                direction === wipeDirectionRightLeft;
              const growsPositive =
                direction === wipeDirectionLeftRight ||
                direction === wipeDirectionUpDown;
              let revealEdge;
              if (axisIsX && direction === wipeDirectionLeftRight) {
                revealEdge = effSpanW * coverage - localOffsetX;
              } else if (axisIsX) {
                revealEdge = effSpanW - effSpanW * coverage - localOffsetX;
              } else if (direction === wipeDirectionUpDown) {
                revealEdge = effSpanH * coverage - localOffsetY;
              } else {
                revealEdge = effSpanH - effSpanH * coverage - localOffsetY;
              }
              const bandStart = revealEdge - bandHalf;
              const bandEnd = revealEdge + bandHalf;
              wipeInfo = {
                axisX: axisIsX ? 1 : 0,
                axisY: axisIsX ? 0 : 1,
                start: Math.min(bandStart, bandEnd),
                end: Math.max(bandStart, bandEnd),
                invert: growsPositive ? 0 : 1,
              };
              if (wipeInfo.end <= wipeInfo.start) {
                wipeInfo.end = wipeInfo.start + 0.0001;
              }
            }
            glDrawMaskWipe(
              comp,
              shape,
              drawXPx,
              drawYPx,
              maskTexture,
              glMatrix,
              wipeInfo,
              op.color,
              opAlpha,
              coverage > 0 ? maskOpacity : 0,
              rotationRad,
              scaleAmt,
              null,
              resolveMaskTiling(state),
              dimensionScaleX,
              dimensionScaleY,
              !!op.image
            );
          }
        }

        if (op.strike) {
          const lineWidth =
            Math.max(1, op.font["font-size"] * 0.06) * destScale;
          const sy = op.y * destScale;
          const x0 = (op.x - op.width / 2) * destScale;
          const x1 = (op.x + op.width / 2) * destScale;
          if (x1 > x0) {
            glDrawLineSegment(comp, x0, x1, sy, lineWidth, op.color, opAlpha);
          }
        }

        if (op.underline) {
          const lineWidth =
            Math.max(1, op.font["font-size"] * 0.06) * destScale;
          const uy =
            (op.y + baselineYFromLineCenter + op.font["font-size"] * 0.06) *
            destScale;
          const startX = (op.x - op.width / 2) * destScale;
          const endX = (op.x + op.width / 2) * destScale;
          if (hasRotation) {
            if (endX > startX)
              glDrawLineSegment(
                comp,
                startX,
                endX,
                uy,
                lineWidth,
                op.color,
                opAlpha
              );
          } else {
            drawUnderlineSegmentsGL(
              comp,
              shape,
              Math.round(drawXPx),
              Math.round(drawYPx),
              startX,
              endX,
              uy,
              lineWidth,
              op.color,
              opAlpha
            );
          }
        }

        comp.fx = null;
      }

      groupStart = groupEnd;
    }

    const ratio = comp.renderRatio;
    const fullW = regionW * destScale;
    const fullH = regionH * destScale;
    const perspectiveGeometry =
      state.layout && state.layout.perspectiveGeometry;
    const bounds = comp.bounds;
    comp.bounds = null;
    let cropX = 0;
    let cropY = 0;
    let cropEndX = fullW;
    let cropEndY = fullH;
    if (bounds && bounds.maxX >= bounds.minX && bounds.maxY >= bounds.minY) {
      const perspectivePadX = perspectiveGeometry
        ? (perspectiveGeometry.maxShiftX +
            perspectiveGeometry.maxCharacterExtent) *
          destScale
        : 0;
      const perspectivePadY = perspectiveGeometry
        ? (perspectiveGeometry.maxShiftY +
            perspectiveGeometry.maxCharacterExtent) *
          destScale
        : 0;
      const cropSnap = destScale * 16;
      const x0 = Math.max(
        0,
        Math.floor((bounds.minX - 2 - perspectivePadX) / cropSnap) * cropSnap
      );
      const y0 = Math.max(
        0,
        Math.floor((bounds.minY - 2 - perspectivePadY) / cropSnap) * cropSnap
      );
      const x1 = Math.min(
        fullW,
        Math.ceil((bounds.maxX + 2 + perspectivePadX) / cropSnap) * cropSnap
      );
      const y1 = Math.min(
        fullH,
        Math.ceil((bounds.maxY + 2 + perspectivePadY) / cropSnap) * cropSnap
      );
      if (x1 > x0 && y1 > y0) {
        cropX = x0;
        cropY = y0;
        cropEndX = x1;
        cropEndY = y1;
      }
    }
    const srcX = Math.floor(cropX * ratio + 1e-6);
    const srcY = Math.floor(cropY * ratio + 1e-6);
    const srcEndX = Math.min(pixelW, Math.ceil(cropEndX * ratio - 1e-6));
    const srcEndY = Math.min(pixelH, Math.ceil(cropEndY * ratio - 1e-6));
    const outW = Math.max(1, srcEndX - srcX);
    const outH = Math.max(1, srcEndY - srcY);
    const output = getStateOutputCanvas(state);
    if (output.canvas.width !== outW || output.canvas.height !== outH) {
      output.canvas.width = outW;
      output.canvas.height = outH;
    }
    output.ctx.setTransform(1, 0, 0, 1, 0, 0);
    output.ctx.clearRect(0, 0, outW, outH);
    output.ctx.drawImage(comp.canvas, srcX, srcY, outW, outH, 0, 0, outW, outH);
    output.serial = (output.serial || 0) + 1;
    output.uri = "";
    output.uriJob = null;
    lastCompositeCrop.x = regionX + srcX / renderScale;
    lastCompositeCrop.y = regionY + srcY / renderScale;
    lastCompositeCrop.scale = renderScale;
    return output.canvas;
  }

  function drawUnderlineSegmentsGL(
    comp,
    glyph,
    glyphX,
    glyphY,
    startX,
    endX,
    y,
    lineWidth,
    color,
    alpha
  ) {
    const stroke = (x1, x2) => {
      if (x2 <= x1) return;
      glDrawLineSegment(comp, x1, x2, y, lineWidth, color, alpha);
    };
    try {
      const w = glyph.canvas.width;
      const rowStart = Math.max(0, Math.floor(y - glyphY - lineWidth / 2));
      const rowEnd = Math.min(
        glyph.canvas.height - 1,
        Math.ceil(y - glyphY + lineWidth / 2)
      );
      const columnStart = Math.max(0, Math.floor(startX - glyphX));
      const columnEnd = Math.min(w - 1, Math.ceil(endX - glyphX));
      const ink = getGlyphInkBand(glyph, rowStart, rowEnd);
      const padding = Math.max(1, Math.ceil(lineWidth / 2) + 1);
      let segmentStart = startX;
      let px = columnStart;
      while (px <= columnEnd) {
        if (!ink[px]) {
          px++;
          continue;
        }
        const inkStart = px;
        while (px <= columnEnd && ink[px]) px++;
        const skipStart = Math.max(startX, glyphX + inkStart - padding);
        const skipEnd = Math.min(endX, glyphX + px + padding);
        stroke(segmentStart, skipStart);
        segmentStart = Math.max(segmentStart, skipEnd);
      }
      stroke(segmentStart, endX);
    } catch (e) {
      stroke(startX, endX);
    }
  }

  function buildVirtualHull(state, anchorX, anchorY) {
    const info = state.cullBounds;
    if (!info) return null;
    const offsetX = anchorX - info.anchorX - 0.5;
    const offsetY = anchorY - info.anchorY - 0.5;
    const x0 = info.x0 + offsetX;
    const x1 = info.x1 + offsetX;
    const y0 = info.y0 + offsetY;
    const y1 = info.y1 + offsetY;
    return [
      [x0, y0],
      [x0, y1],
      [x1, y1],
      [x1, y0],
    ];
  }

  function cloneHull(hull) {
    return hull.map((point) => [point[0], point[1]]);
  }

  function installVirtualHull(renderer) {
    if (renderer.irisHullInstalled) return;
    const original = renderer._getConvexHullPointsForDrawable;
    if (typeof original !== "function") return;
    renderer.irisHullInstalled = true;
    renderer._getConvexHullPointsForDrawable = function (drawableID) {
      const drawable = this._allDrawables[drawableID];
      const skin = drawable && drawable.skin;
      if (skin && skin.irisVirtualHull) return cloneHull(skin.irisVirtualHull);
      return original.call(this, drawableID);
    };
  }

  function isTextDrawable(renderer, drawableID) {
    const drawable = renderer._allDrawables[drawableID];
    if (!drawable) return false;
    let target = drawable.irisTarget;
    if (!target || target.drawableID !== drawableID) {
      target =
        runtime.targets.find(
          (candidate) => candidate.drawableID === drawableID
        ) || null;
      drawable.irisTarget = target;
      if (!target) return false;
    }
    if (target.getCustomState(stateKey)) return true;
    const original =
      target.sprite && target.sprite.clones ? target.sprite.clones[0] : null;
    return (
      !!original && original !== target && !!original.getCustomState(stateKey)
    );
  }

  function installFencePatch(renderer) {
    if (!renderer || renderer.irisFenceInstalled) return;
    const original = renderer.getFencedPositionOfDrawable;
    if (typeof original !== "function") return;
    renderer.irisFenceInstalled = true;
    renderer.getFencedPositionOfDrawable = function (drawableID, position) {
      if (isTextDrawable(this, drawableID)) return [position[0], position[1]];
      return original.call(this, drawableID, position);
    };
  }

  function installLinearFiltering(skin, state) {
    skin.useNearest = function (scale) {
      if (!state.smoothing) return true;
      const s = Math.max(Math.abs(scale[0]), Math.abs(scale[1]));
      return s >= (skin._costumeResolution || destScale) * 100 - 5;
    };
  }

  function pushCanvasToDrawable(
    target,
    canvas,
    width,
    height,
    anchorX,
    anchorY,
    resolution
  ) {
    const startTime = perfStart();
    try {
      pushCanvasToDrawableNow(
        target,
        canvas,
        width,
        height,
        anchorX,
        anchorY,
        resolution
      );
    } finally {
      perfEnd("render.pushSkin", startTime);
    }
  }

  function pushCanvasToDrawableNow(
    target,
    canvas,
    width,
    height,
    anchorX,
    anchorY,
    resolution
  ) {
    const state = getState(target);
    const rotationCenter = [
      anchorX != null ? anchorX : width / 2,
      anchorY != null ? anchorY : height / 2,
    ];
    const virtualHull = buildVirtualHull(
      state,
      rotationCenter[0],
      rotationCenter[1]
    );
    if (virtualHull) installVirtualHull(renderer);
    canvas.reusable = false;

    if (state.skinId === null) {
      const BitmapSkin = renderer.exports.BitmapSkin;
      const skinId = renderer._nextSkinId++;
      const skin = new BitmapSkin(skinId, renderer);
      installLinearFiltering(skin, state);
      renderer._allSkins[skinId] = skin;
      state.skinId = skinId;
      skin.setBitmap(canvas, resolution || destScale, rotationCenter);
    } else {
      renderer.updateBitmapSkin(
        state.skinId,
        canvas,
        resolution || destScale,
        rotationCenter
      );
      const current = renderer._allSkins[state.skinId];
      if (
        current &&
        !Object.prototype.hasOwnProperty.call(current, "useNearest")
      ) {
        installLinearFiltering(current, state);
      }
    }
    const drawable = renderer._allDrawables[target.drawableID];
    const skin = renderer._allSkins[state.skinId];
    if (skin) skin.irisVirtualHull = virtualHull;
    if (!drawable || drawable.skin !== skin) {
      renderer.updateDrawableSkinId(target.drawableID, state.skinId);
    }
    if (drawable && virtualHull)
      drawable.setConvexHullPoints(cloneHull(virtualHull));
    runtime.requestRedraw();
  }

  function clearTarget(target) {
    const state = getState(target);
    state.visible = false;
    state.revealToken++;
    state.isTyping = false;
    clearTypingBox(state);
    state.paintDirty = true;
    state.paintFingerprint = null;
    state.charMasks = {};
    state.charMasksVersion++;
    state.charMaskGeometryVersion++;
    const costume = target.getCurrentCostume();
    if (costume) {
      renderer.updateDrawableSkinId(target.drawableID, costume.skinId);
      if (state.skinId !== null) {
        if (renderer._allSkins[state.skinId])
          renderer.destroySkin(state.skinId);
        state.skinId = null;
      }
      releaseStateOutputCanvas(state);
      runtime.requestRedraw();
    }
  }

  function startTypingCharacterHat(target, char, index) {
    const current = {
      char,
      index,
    };
    target._irisTypingChar = current;
    const threads = runtime.startHats(
      "g1nxIrisText_onCharacterType",
      null,
      target
    );
    if (Array.isArray(threads)) {
      for (const thread of threads) {
        thread._irisChar = current;
      }
    }
    target._irisTypingChar = null;
  }

  function startTypingFinishedHat(target) {
    runtime.startHats("g1nxIrisText_onTypingFinished", null, target);
  }

  function startCharAnimationFinishedHat(target) {
    runtime.startHats("g1nxIrisText_onCharAnimationFinished", null, target);
  }

  function taggedCharacterIndices(target, tag) {
    const state = getState(target);
    const shapeKey = getShapeKey(state);
    let cache = state.taggedIndicesCache;
    if (!cache || state.taggedIndicesCacheKey !== shapeKey) {
      cache = new Map();
      state.taggedIndicesCache = cache;
      state.taggedIndicesCacheKey = shapeKey;
    }
    let indices = cache.get(tag);
    if (indices) return indices;

    const chars = parseRichText(state.rawText, state.baseStyle);
    indices = [];
    for (let index = 0; index < chars.length; index++) {
      if (chars[index].tags.includes(tag)) indices.push(index);
    }
    cache.set(tag, indices);
    return indices;
  }

  function taggedCharacterEntries(target, tag) {
    const state = getState(target);
    const shapeKey = getShapeKey(state);
    let cache = state.taggedEntriesCache;
    if (!cache || state.taggedEntriesCacheKey !== shapeKey) {
      cache = new Map();
      state.taggedEntriesCache = cache;
      state.taggedEntriesCacheKey = shapeKey;
    }
    let entries = cache.get(tag);
    if (entries) return entries;

    const chars = parseRichText(state.rawText, state.baseStyle);
    entries = [];
    for (let index = 0; index < chars.length; index++) {
      const position = chars[index].tags.lastIndexOf(tag);
      if (position === -1) continue;
      const data = (chars[index].tagData || [])[position];
      entries.push({ index, data: data === undefined ? "" : data });
    }
    cache.set(tag, entries);
    return entries;
  }

  function charLineIndices(target) {
    const state = getState(target);
    const shapeKey = getShapeKey(state);
    if (
      state.charLineIndicesCache &&
      state.charLineIndicesCacheKey === shapeKey
    ) {
      return state.charLineIndicesCache;
    }
    const chars = parseRichText(state.rawText, state.baseStyle);
    const indices = [];
    let line = 1;
    for (let index = 0; index < chars.length; index++) {
      if (chars[index].char === "\n") {
        line++;
        continue;
      }
      indices.push({ charIndex: index, line });
    }
    state.charLineIndicesCache = indices;
    state.charLineIndicesCacheKey = shapeKey;
    return indices;
  }

  const wordSplitRe = /\S+/g;

  function wordSpans(target) {
    const state = getState(target);
    const shapeKey = getShapeKey(state);
    if (state.wordSpansCache && state.wordSpansCacheKey === shapeKey) {
      return state.wordSpansCache;
    }
    const plain = stripMarkup(state.rawText);
    const spans = [];
    wordSplitRe.lastIndex = 0;
    let match;
    while ((match = wordSplitRe.exec(plain)) !== null) {
      spans.push({
        text: match[0],
        index: match.index,
        charIndex: match.index + 1,
      });
    }
    state.wordSpansCache = spans;
    state.wordSpansCacheKey = shapeKey;
    return spans;
  }

  class IrisText {
    constructor() {
      this._onTargetRemoved = this._onTargetRemoved.bind(this);
      this._onProjectStopAll = this._onProjectStopAll.bind(this);
      this._onRuntimePaused = this._onRuntimePaused.bind(this);
      this._onRuntimeUnpaused = this._onRuntimeUnpaused.bind(this);
      if (runtime.ext_irisText && runtime.ext_irisText !== this) {
        runtime.removeListener(
          "targetWasRemoved",
          runtime.ext_irisText._onTargetRemoved
        );
        runtime.removeListener(
          "PROJECT_STOP_ALL",
          runtime.ext_irisText._onProjectStopAll
        );
        if (typeof runtime.ext_irisText._onRuntimePaused === "function")
          runtime.removeListener(
            "RUNTIME_PAUSED",
            runtime.ext_irisText._onRuntimePaused
          );
        if (typeof runtime.ext_irisText._onRuntimeUnpaused === "function")
          runtime.removeListener(
            "RUNTIME_UNPAUSED",
            runtime.ext_irisText._onRuntimeUnpaused
          );
        if (typeof runtime.ext_irisText._destroyGlyphWorker === "function")
          runtime.ext_irisText._destroyGlyphWorker();
      }
      runtime.on("targetWasRemoved", this._onTargetRemoved);
      runtime.on("PROJECT_STOP_ALL", this._onProjectStopAll);
      if (Scratch.extensions.isPenguinMod) {
        runtime.on("RUNTIME_PAUSED", this._onRuntimePaused);
        runtime.on("RUNTIME_UNPAUSED", this._onRuntimeUnpaused);
      }
      runtime.ext_irisText = this;
      installFencePatch(renderer);
      if (typeof runtime.registerCompiledExtensionBlocks === "function") {
        runtime.registerCompiledExtensionBlocks(
          "irisText",
          this.getCompileInfo()
        );
      }
      ensurePreDrawHook();
      startGlyphWorker();
      startupWarmup();
    }

    _onRuntimePaused() {
      if (charAnimationsPausedAt !== null) return;
      charAnimationsPausedAt = nowMs();
      releaseAnimationTicker();
    }

    _onRuntimeUnpaused() {
      if (charAnimationsPausedAt === null) return;
      const pausedDuration = nowMs() - charAnimationsPausedAt;
      for (const anim of charAnimations.values())
        anim.startTime += pausedDuration;
      charAnimationsPausedAt = null;
      ensureAnimationTicker();
    }

    setPerfEnabled(enabled) {
      perf.enabled = Scratch.Cast.toBoolean(enabled);
    }

    resetPerf() {
      perf.stats.clear();
    }

    getPerfReport() {
      return perfReport();
    }

    setGlyphWorkerEnabled(enabled) {
      setGlyphWorkerEnabled(enabled);
    }

    getGlyphWorkerStatus() {
      return glyphWorkerStatus();
    }

    _destroyGlyphWorker() {
      destroyGlyphWorker();
    }

    *_repeatCompiledTag(tagInput, func, thread, target, stage) {
      const tag = Scratch.Cast.toString(tagInput).toLowerCase();
      const indices = taggedCharacterIndices(target, tag);
      const rootFrame = thread.stackFrames[0];
      rootFrame.irisTagCharacterNumber = 0;

      for (const index of indices) {
        rootFrame.irisTagCharacterNumber = index + 1;
        yield* func(thread, target, runtime, stage);
      }
    }

    *_repeatCompiledTagData(tagInput, func, thread, target, stage) {
      const tag = Scratch.Cast.toString(tagInput).toLowerCase();
      const entries = taggedCharacterEntries(target, tag);
      const rootFrame = thread.stackFrames[0];
      rootFrame.irisTagCharacterNumber = 0;
      rootFrame.irisTagData = "";

      for (const entry of entries) {
        rootFrame.irisTagCharacterNumber = entry.index + 1;
        rootFrame.irisTagData = entry.data;
        yield* func(thread, target, runtime, stage);
      }
    }

    *_repeatCompiledCharInLine(func, thread, target, stage) {
      const entries = charLineIndices(target);
      const rootFrame = thread.stackFrames[0];
      rootFrame.irisTagCharacterNumber = 0;
      rootFrame.irisLineNumber = 0;

      for (const entry of entries) {
        rootFrame.irisTagCharacterNumber = entry.charIndex + 1;
        rootFrame.irisLineNumber = entry.line;
        yield* func(thread, target, runtime, stage);
      }
    }

    *_repeatCompiledWord(func, thread, target, stage) {
      const words = wordSpans(target);
      const rootFrame = thread.stackFrames[0];
      rootFrame.irisWordNumber = 0;
      rootFrame.irisWordValue = "";
      rootFrame.irisTagCharacterNumber = 0;

      for (let i = 0; i < words.length; i++) {
        rootFrame.irisWordNumber = i + 1;
        rootFrame.irisWordValue = words[i].text;
        rootFrame.irisTagCharacterNumber = words[i].charIndex;
        yield* func(thread, target, runtime, stage);
      }
    }

    getCompileInfo() {
      const info = {
        ir: {
          repeatForTag: (generator, block) => ({
            kind: "stack",
            tag: generator.descendInputOfBlock(block, "TAG"),
            substack: generator.descendSubstack(block, "SUBSTACK"),
          }),
          repeatForTagData: (generator, block) => ({
            kind: "stack",
            tag: generator.descendInputOfBlock(block, "TAG"),
            substack: generator.descendSubstack(block, "SUBSTACK"),
          }),
          currentTagData: () => ({
            kind: "input",
          }),
          repeatForCharInLine: (generator, block) => ({
            kind: "stack",
            substack: generator.descendSubstack(block, "SUBSTACK"),
          }),
          repeatForEachWord: (generator, block) => ({
            kind: "stack",
            substack: generator.descendSubstack(block, "SUBSTACK"),
          }),
          currentCharValue: () => ({
            kind: "input",
          }),
          currentCharIndex: () => ({
            kind: "input",
          }),
          currentLineIndex: () => ({
            kind: "input",
          }),
          currentWordIndex: () => ({
            kind: "input",
          }),
          currentWordValue: () => ({
            kind: "input",
          }),
        },
        js: {
          repeatForTag: (node, compiler, imports) => {
            const temp = compiler.source;
            compiler.source = "(function*(thread, target, runtime, stage) {\n";
            if (node.substack) {
              compiler.descendStack(node.substack, new imports.Frame(false));
            }
            compiler.source += "})";
            const funcExpr = compiler.source;
            compiler.source = temp;
            compiler.source += `yield* runtime.ext_irisText._repeatCompiledTag(${compiler.descendInput(node.tag).asString()}, ${funcExpr}, thread, target, stage);\n`;
          },
          repeatForTagData: (node, compiler, imports) => {
            const temp = compiler.source;
            compiler.source = "(function*(thread, target, runtime, stage) {\n";
            if (node.substack) {
              compiler.descendStack(node.substack, new imports.Frame(false));
            }
            compiler.source += "})";
            const funcExpr = compiler.source;
            compiler.source = temp;
            compiler.source += `yield* runtime.ext_irisText._repeatCompiledTagData(${compiler.descendInput(node.tag).asString()}, ${funcExpr}, thread, target, stage);\n`;
          },
          currentTagData: (node, compiler, imports) => {
            return new imports.TypedInput(
              '(thread && thread.stackFrames[0] && thread.stackFrames[0].irisTagData !== undefined ? thread.stackFrames[0].irisTagData : "")',
              imports.TYPE_STRING
            );
          },
          repeatForCharInLine: (node, compiler, imports) => {
            const temp = compiler.source;
            compiler.source = "(function*(thread, target, runtime, stage) {\n";
            if (node.substack) {
              compiler.descendStack(node.substack, new imports.Frame(false));
            }
            compiler.source += "})";
            const funcExpr = compiler.source;
            compiler.source = temp;
            compiler.source += `yield* runtime.ext_irisText._repeatCompiledCharInLine(${funcExpr}, thread, target, stage);\n`;
          },
          repeatForEachWord: (node, compiler, imports) => {
            const temp = compiler.source;
            compiler.source = "(function*(thread, target, runtime, stage) {\n";
            if (node.substack) {
              compiler.descendStack(node.substack, new imports.Frame(false));
            }
            compiler.source += "})";
            const funcExpr = compiler.source;
            compiler.source = temp;
            compiler.source += `yield* runtime.ext_irisText._repeatCompiledWord(${funcExpr}, thread, target, stage);\n`;
          },
          currentCharValue: (node, compiler, imports) => {
            return new imports.TypedInput(
              '(thread && thread._irisChar ? thread._irisChar.char : (target && target._irisTypingChar ? target._irisTypingChar.char : ""))',
              imports.TYPE_STRING
            );
          },
          currentCharIndex: (node, compiler, imports) => {
            return new imports.TypedInput(
              "(thread && thread.stackFrames[0] && thread.stackFrames[0].irisTagCharacterNumber !== undefined ? thread.stackFrames[0].irisTagCharacterNumber : (thread && thread._irisChar ? thread._irisChar.index + 1 : (target && target._irisTypingChar ? target._irisTypingChar.index + 1 : 0)))",
              imports.TYPE_NUMBER
            );
          },
          currentLineIndex: (node, compiler, imports) => {
            return new imports.TypedInput(
              "(thread && thread.stackFrames[0] && thread.stackFrames[0].irisLineNumber !== undefined ? thread.stackFrames[0].irisLineNumber : 0)",
              imports.TYPE_NUMBER
            );
          },
          currentWordIndex: (node, compiler, imports) => {
            return new imports.TypedInput(
              "(thread && thread.stackFrames[0] && thread.stackFrames[0].irisWordNumber !== undefined ? thread.stackFrames[0].irisWordNumber : 0)",
              imports.TYPE_NUMBER
            );
          },
          currentWordValue: (node, compiler, imports) => {
            return new imports.TypedInput(
              '(thread && thread.stackFrames[0] && thread.stackFrames[0].irisWordValue !== undefined ? thread.stackFrames[0].irisWordValue : "")',
              imports.TYPE_STRING
            );
          },
        },
      };
      for (const section of [info.ir, info.js]) {
        for (const opcode of Object.keys(section)) {
          section[opcode + "_nitrobolt"] = section[opcode];
        }
      }
      return info;
    }

    _onTargetRemoved(target) {
      glyphWorker.waiters.delete(target);
      const state = target.getCustomState(stateKey);
      if (state && state.skinId !== null) {
        renderer.destroySkin(state.skinId);
        state.skinId = null;
      }
      if (state) releaseStateOutputCanvas(state);
      clearCharAnimationsForTarget(target.id);
      if (!charAnimations.size) releaseAnimationTicker();
    }

    _onProjectStopAll() {
      runtime.targets.forEach((t) => {
        const state = t.getCustomState(stateKey);
        if (state) state.isTyping = false;
      });
      charAnimations.clear();
      charAnimationsByTarget.clear();
      releaseAnimationTicker();
    }

    getInfo() {
      const nitroBolt = Scratch.extensions.isNitroBolt;
      return {
        id: "g1nxIrisText",
        name: Scratch.translate("Iris Text"),
        docsURI: "https://hackmd.io/@Gen1x01/iris-text",
        color1: colorPrimary,
        color2: colorSecondary,
        color3: colorTertiary,
        blockIconURI: blockIconURI,
        blocks: [
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Display"),
          },
          {
            opcode: "setText",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("show text [TEXT]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: defaultText,
              },
            },
          },
          {
            opcode: "appendText",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("append text [TEXT]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: " - This is extra text!",
              },
            },
          },
          {
            opcode: "addLine",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("add line [TEXT]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "This is another line!",
              },
            },
          },
          {
            opcode: "clearText",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("show sprite (hide text)"),
          },
          {
            opcode: "renderNow",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("refresh text"),
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Style"),
          },
          {
            opcode: "setBaseColor",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set text color to [COLOR]"),
            arguments: {
              COLOR: {
                type: Scratch.ArgumentType.COLOR,
              },
            },
          },
          {
            opcode: "setBaseSize",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set text size to [SIZE]"),
            arguments: {
              SIZE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 32,
              },
            },
          },
          {
            opcode: "setFont",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set font to [FONT]"),
            arguments: {
              FONT: {
                type: Scratch.ArgumentType.STRING,
                menu: "FONT",
                defaultValue: handwritingId,
              },
            },
          },
          {
            opcode: "getKerningValues",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("kerning values (px) for [GLYPHS]"),
            arguments: {
              GLYPHS: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "AV",
              },
            },
          },
          {
            opcode: "setAlign",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("align text [ALIGN]"),
            arguments: {
              ALIGN: {
                type: Scratch.ArgumentType.STRING,
                menu: "ALIGN",
                defaultValue: "center",
              },
            },
          },
          {
            opcode: "setSmoothing",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("smoothing [ENABLED]"),
            hideFromPalette: true,
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "on",
              },
            },
          },
          {
            opcode: "setSmoothingForThisSprite",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("turn smoothing [ENABLED] for [SPRITE]"),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "on",
              },
              SPRITE: {
                type: Scratch.ArgumentType.STRING,
                menu: "SPRITE",
                defaultValue: "_myself_",
              },
            },
          },
          {
            opcode: "setGlobalTextResolution",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set text resolution [RESOLUTION]"),
            arguments: {
              RESOLUTION: {
                type: Scratch.ArgumentType.STRING,
                menu: "TEXT_RESOLUTION",
                defaultValue: "3x",
              },
            },
          },
          {
            opcode: "setTextResolutionForSprite",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set text resolution [RESOLUTION] for [SPRITE]"
            ),
            arguments: {
              RESOLUTION: {
                type: Scratch.ArgumentType.STRING,
                menu: "SPRITE_TEXT_RESOLUTION",
                defaultValue: "3x",
              },
              SPRITE: {
                type: Scratch.ArgumentType.STRING,
                menu: "SPRITE",
                defaultValue: "_myself_",
              },
            },
          },
          {
            opcode: "getTextResolution",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("text resolution for [TARGET]"),
            arguments: {
              TARGET: {
                type: Scratch.ArgumentType.STRING,
                menu: "TEXT_RESOLUTION_TARGET",
                defaultValue: "_global_",
              },
            },
          },
          {
            opcode: "getTextImageURI",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("text image data URI of [SPRITE]"),
            arguments: {
              SPRITE: {
                type: Scratch.ArgumentType.STRING,
                menu: "SPRITE",
                defaultValue: "_myself_",
              },
            },
          },
          {
            opcode: "setOffscreenCulling",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "offscreen culling (experimental) [ENABLED]"
            ),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "off",
              },
            },
          },
          {
            opcode: "setEmojiMode",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set emoji mode to [MODE]"),
            arguments: {
              MODE: {
                type: Scratch.ArgumentType.STRING,
                menu: "EMOJI_MODE",
                defaultValue: "colored",
              },
            },
          },
          {
            opcode: "setGrowDownwardOnly",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("grow downward only [ENABLED]"),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "off",
              },
            },
          },
          {
            opcode: "setVerticalTextAnchor",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("vertical text anchor [ANCHOR]"),
            arguments: {
              ANCHOR: {
                type: Scratch.ArgumentType.STRING,
                menu: "VERTICAL_ANCHOR",
                defaultValue: "top",
              },
            },
          },
          {
            opcode: "setVerticalAnchorLine",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("vertically anchor text to line [LINE]"),
            arguments: {
              LINE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
            },
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Typing"),
          },
          {
            opcode: "typeText",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("type [TEXT]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: defaultText,
              },
            },
          },
          {
            opcode: "typeNewLine",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("type new line [TEXT]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "This is another line!",
              },
            },
          },
          {
            opcode: "typeAppendText",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("type and append [TEXT]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: " - This is extra text!",
              },
            },
          },
          "---",
          {
            opcode: "skipTyping",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("skip typing"),
          },
          {
            opcode: "stopTyping",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("stop typing"),
          },
          {
            opcode: "isTyping",
            blockType: Scratch.BlockType.BOOLEAN,
            text: Scratch.translate("is typing?"),
          },
          "---",
          {
            opcode: "setTypingSpeed",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set typing speed for [GROUP] characters to [SECONDS] seconds"
            ),
            arguments: {
              GROUP: {
                type: Scratch.ArgumentType.STRING,
                menu: "TYPING_GROUP",
                defaultValue: "default",
              },
              SECONDS: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0.05,
              },
            },
          },
          {
            opcode: "setAllTypingSpeeds",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set typing speed for all categories to [SECONDS] seconds"
            ),
            arguments: {
              SECONDS: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0.05,
              },
            },
          },
          {
            opcode: "setCustomTypingSpeed",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set typing speed for custom characters [CHARS] to [SECONDS] seconds"
            ),
            arguments: {
              CHARS: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "…",
              },
              SECONDS: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0.2,
              },
            },
          },
          "---",
          {
            opcode: "onCharacterType",
            blockType: Scratch.BlockType.EVENT,
            isEdgeActivated: false,
            shouldRestartExistingThreads: false,
            text: Scratch.translate("on character type"),
          },
          {
            opcode: "onTypingFinished",
            blockType: Scratch.BlockType.EVENT,
            isEdgeActivated: false,
            shouldRestartExistingThreads: false,
            text: Scratch.translate("when typing finishes"),
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Text Shadow"),
          },
          {
            opcode: "setTextShadowEnabled",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("text shadow [ENABLED]"),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "on",
              },
            },
          },
          "---",
          {
            opcode: "setTextShadowColor",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set shadow color to [COLOR]"),
            arguments: {
              COLOR: {
                type: Scratch.ArgumentType.COLOR,
              },
            },
          },
          {
            opcode: "setTextShadowOpacity",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set shadow opacity to [PCT] %"),
            arguments: {
              PCT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 50,
              },
            },
          },
          {
            opcode: "setTextShadowBlur",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set shadow blur to [BLUR]"),
            arguments: {
              BLUR: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 8,
              },
            },
          },
          {
            opcode: "setTextShadowOffset",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set shadow offset x [X] y [Y]"),
            arguments: {
              X: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 4,
              },
              Y: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 4,
              },
            },
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Text Background"),
          },
          {
            opcode: "setTextBackgroundEnabled",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("text background [ENABLED]"),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "on",
              },
            },
          },
          "---",
          {
            opcode: "setTextBackgroundColor",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set text background color to [COLOR]"),
            arguments: {
              COLOR: {
                type: Scratch.ArgumentType.COLOR,
              },
            },
          },
          {
            opcode: "setTextBackgroundOpacity",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set text background opacity to [PCT] %"),
            arguments: {
              PCT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 50,
              },
            },
          },
          {
            opcode: "setTextBackgroundRadius",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set text background radius to [RADIUS]"),
            arguments: {
              RADIUS: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 8,
              },
            },
          },
          {
            opcode: "setTextBackgroundPadding",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set text background padding to [PADDING]"),
            arguments: {
              PADDING: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 8,
              },
            },
          },
          {
            opcode: "setBackgroundBorder",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set background border color to [COLOR] size to [SIZE]"
            ),
            arguments: {
              COLOR: {
                type: Scratch.ArgumentType.COLOR,
              },
              SIZE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 2,
              },
            },
          },
          {
            opcode: "setBackgroundBorderColor",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set background border color to [COLOR]"),
            arguments: {
              COLOR: {
                type: Scratch.ArgumentType.COLOR,
              },
            },
          },
          {
            opcode: "setBackgroundBorderSize",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set background border size to [SIZE]"),
            arguments: {
              SIZE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 2,
              },
            },
          },
          {
            opcode: "setBackgroundBorderRoundness",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set background border roundness to [ROUNDNESS] %"
            ),
            arguments: {
              ROUNDNESS: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 100,
              },
            },
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Text Border"),
          },
          {
            opcode: "setTextBorderEnabled",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("text border [ENABLED]"),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "on",
              },
            },
          },
          {
            opcode: "setTextBorderColor",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set text border color to [COLOR]"),
            arguments: {
              COLOR: {
                type: Scratch.ArgumentType.COLOR,
              },
            },
          },
          {
            opcode: "setTextBorderOpacity",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set text border opacity to [PCT] %"),
            arguments: {
              PCT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 100,
              },
            },
          },
          {
            opcode: "setTextBorderSize",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set text border size to [SIZE]"),
            arguments: {
              SIZE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 2,
              },
            },
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Size Constraints"),
          },
          {
            opcode: "setMaxWidth",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set max width to [WIDTH]"),
            arguments: {
              WIDTH: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 200,
              },
            },
          },
          {
            opcode: "setMaxHeight",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set max height to [HEIGHT]"),
            arguments: {
              HEIGHT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 200,
              },
            },
          },
          {
            opcode: "setMaxDimensions",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set max width to [WIDTH] and max height to [HEIGHT]"
            ),
            arguments: {
              WIDTH: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 200,
              },
              HEIGHT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 200,
              },
            },
          },
          {
            opcode: "clearMaxDimensions",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("remove max width and height bounds"),
          },
          {
            opcode: "setWordWrap",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("word wrapping [ENABLED]"),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "on",
              },
            },
          },
          {
            opcode: "setLetterSpacing",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set letter spacing to [SPACE]"),
            arguments: {
              SPACE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
            },
          },
          {
            opcode: "setLineHeight",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set line height to [HEIGHT]"),
            arguments: {
              HEIGHT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1.2,
              },
            },
          },
          {
            opcode: "setLineHeightUsesDefaultSize",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "line height dependent on default font size [ENABLED]"
            ),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "off",
              },
            },
          },
          {
            opcode: "setListingPadding",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("listing padding [ENABLED]"),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "on",
              },
            },
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Settings"),
          },
          {
            opcode: "setMasksToStageCoordinates",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("map masks to stage coordinates [ENABLED]"),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "on",
              },
            },
          },
          {
            opcode: "exportSettings",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("export settings as JSON"),
          },
          {
            opcode: "applyExportSettings",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "apply JSON export settings [SETTINGS] to [SPRITE]"
            ),
            arguments: {
              SETTINGS: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: '{"version":1}',
              },
              SPRITE: {
                type: Scratch.ArgumentType.STRING,
                menu: "SPRITE",
                defaultValue: "_myself_",
              },
            },
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Image Dictionary"),
          },
          {
            opcode: "setImageEntry",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set image [NAME] to costume [COSTUME]"),
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: "logo" },
              COSTUME: {
                type: Scratch.ArgumentType.STRING,
                menu: "IMAGE_COSTUME",
              },
            },
          },
          {
            opcode: "removeImageEntry",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("remove image [NAME]"),
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: "logo" },
            },
          },
          {
            opcode: "setImageEntrySize",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set size of icon [NAME] to [SIZE] %"),
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: "logo" },
              SIZE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 100 },
            },
          },
          {
            opcode: "setDefaultImageSize",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set default icon size to [SIZE] %"),
            arguments: {
              SIZE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 100 },
            },
          },
          {
            opcode: "setImageSmoothing",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("image smoothing [ENABLED]"),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "on",
              },
            },
          },
          {
            opcode: "imageMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("icon [NAME] at size [SIZE] %"),
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: "logo" },
              SIZE: {
                type: Scratch.ArgumentType.STRING,
                menu: "ICON_SIZE",
                defaultValue: "default",
              },
            },
          },
          {
            opcode: "exportImageDictionary",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("image dictionary as JSON"),
          },
          {
            opcode: "applyImageDictionary",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("load image dictionary JSON [JSON]"),
            arguments: {
              JSON: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: '{"version":1,"images":{}}',
              },
            },
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Tag Loops"),
          },
          {
            opcode: "repeatForTag",
            blockType: Scratch.BlockType.LOOP,
            text: Scratch.translate("repeat for blocks in tag [TAG] [CHAR]"),
            branchCount: 1,
            hideFromPalette: nitroBolt,
            arguments: {
              TAG: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "shake",
              },
              CHAR: {
                type: Scratch.ArgumentType.STRING,
                fillIn: "currentCharIndex",
              },
            },
          },
          {
            opcode: "repeatForTag_nitrobolt",
            blockType: Scratch.BlockType.LOOP,
            text: Scratch.translate("repeat for blocks in tag [TAG] [CHAR]"),
            branchCount: 1,
            hideFromPalette: !nitroBolt,
            arguments: {
              TAG: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "shake",
              },
              CHAR: {
                type: Scratch.ArgumentType.STRING,
                shadow: "currentCharIndex_nitrobolt",
              },
            },
          },
          {
            opcode: "repeatForTagData",
            blockType: Scratch.BlockType.LOOP,
            text: Scratch.translate(
              "repeat for blocks in tag [TAG] [CHAR] [DATA]"
            ),
            branchCount: 1,
            hideFromPalette: nitroBolt,
            arguments: {
              TAG: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "shake",
              },
              CHAR: {
                type: Scratch.ArgumentType.STRING,
                fillIn: "currentCharIndex",
              },
              DATA: {
                type: Scratch.ArgumentType.STRING,
                fillIn: "currentTagData",
              },
            },
          },
          {
            opcode: "repeatForTagData_nitrobolt",
            blockType: Scratch.BlockType.LOOP,
            text: Scratch.translate(
              "repeat for blocks in tag [TAG] [CHAR] [DATA]"
            ),
            branchCount: 1,
            hideFromPalette: !nitroBolt,
            arguments: {
              TAG: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "shake",
              },
              CHAR: {
                type: Scratch.ArgumentType.STRING,
                shadow: "currentCharIndex_nitrobolt",
              },
              DATA: {
                type: Scratch.ArgumentType.STRING,
                shadow: "currentTagData_nitrobolt",
              },
            },
          },
          {
            opcode: "repeatForEachChar",
            blockType: Scratch.BlockType.LOOP,
            text: Scratch.translate("repeat for each character [CHAR]"),
            branchCount: 1,
            hideFromPalette: nitroBolt,
            arguments: {
              CHAR: {
                type: Scratch.ArgumentType.STRING,
                fillIn: "currentCharIndex",
              },
            },
          },
          {
            opcode: "repeatForEachChar_nitrobolt",
            blockType: Scratch.BlockType.LOOP,
            text: Scratch.translate("repeat for each character [CHAR]"),
            branchCount: 1,
            hideFromPalette: !nitroBolt,
            arguments: {
              CHAR: {
                type: Scratch.ArgumentType.STRING,
                shadow: "currentCharIndex_nitrobolt",
              },
            },
          },
          {
            opcode: "currentCharIndex",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("character #"),
            canDragDuplicate: true,
            hideFromPalette: true,
          },
          {
            opcode: "currentCharIndex_nitrobolt",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("character #"),
            duplicateOnDrag: true,
            hideFromPalette: true,
          },
          {
            opcode: "currentTagData",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("tag data"),
            canDragDuplicate: true,
            hideFromPalette: true,
          },
          {
            opcode: "currentTagData_nitrobolt",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("tag data"),
            duplicateOnDrag: true,
            hideFromPalette: true,
          },
          "---",
          {
            opcode: "repeatForCharInLine",
            blockType: Scratch.BlockType.LOOP,
            text: Scratch.translate(
              "repeat for each character in line [CHAR] [LINE]"
            ),
            branchCount: 1,
            hideFromPalette: nitroBolt,
            arguments: {
              CHAR: {
                type: Scratch.ArgumentType.STRING,
                fillIn: "currentCharIndex",
              },
              LINE: {
                type: Scratch.ArgumentType.STRING,
                fillIn: "currentLineIndex",
              },
            },
          },
          {
            opcode: "repeatForCharInLine_nitrobolt",
            blockType: Scratch.BlockType.LOOP,
            text: Scratch.translate(
              "repeat for each character in line [CHAR] [LINE]"
            ),
            branchCount: 1,
            hideFromPalette: !nitroBolt,
            arguments: {
              CHAR: {
                type: Scratch.ArgumentType.STRING,
                shadow: "currentCharIndex_nitrobolt",
              },
              LINE: {
                type: Scratch.ArgumentType.STRING,
                shadow: "currentLineIndex_nitrobolt",
              },
            },
          },
          {
            opcode: "currentLineIndex",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("line #"),
            canDragDuplicate: true,
            hideFromPalette: true,
          },
          {
            opcode: "currentLineIndex_nitrobolt",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("line #"),
            duplicateOnDrag: true,
            hideFromPalette: true,
          },
          "---",
          {
            opcode: "repeatForEachWord",
            blockType: Scratch.BlockType.LOOP,
            text: Scratch.translate(
              "repeat for each word in text [WORD] [CHAR]"
            ),
            branchCount: 1,
            hideFromPalette: nitroBolt,
            arguments: {
              WORD: {
                type: Scratch.ArgumentType.STRING,
                fillIn: "currentWordIndex",
              },
              CHAR: {
                type: Scratch.ArgumentType.STRING,
                fillIn: "currentCharIndex",
              },
            },
          },
          {
            opcode: "repeatForEachWord_nitrobolt",
            blockType: Scratch.BlockType.LOOP,
            text: Scratch.translate(
              "repeat for each word in text [WORD] [CHAR]"
            ),
            branchCount: 1,
            hideFromPalette: !nitroBolt,
            arguments: {
              WORD: {
                type: Scratch.ArgumentType.STRING,
                shadow: "currentWordIndex_nitrobolt",
              },
              CHAR: {
                type: Scratch.ArgumentType.STRING,
                shadow: "currentCharIndex_nitrobolt",
              },
            },
          },
          {
            opcode: "currentWordIndex",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("word #"),
            canDragDuplicate: true,
            hideFromPalette: true,
          },
          {
            opcode: "currentWordIndex_nitrobolt",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("word #"),
            duplicateOnDrag: true,
            hideFromPalette: true,
          },
          {
            opcode: "currentWordValue",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("current word"),
            canDragDuplicate: true,
            hideFromPalette: true,
          },
          {
            opcode: "currentWordValue_nitrobolt",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("current word"),
            duplicateOnDrag: true,
            hideFromPalette: true,
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Character Transforms"),
          },
          {
            opcode: "setResetCharTransformsOnText",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "reset character transforms on show/type text [ENABLED]"
            ),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "on",
              },
            },
          },
          "---",
          {
            opcode: "setCharPos",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [INDEX] position to x: [X] y: [Y]"
            ),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              X: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
              Y: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
            },
          },
          {
            opcode: "changeCharPos",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "change character [INDEX] position by x: [X] y: [Y]"
            ),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              X: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
              Y: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
            },
          },
          {
            opcode: "setCharAxisPos",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set character [INDEX] [AXIS] to [VALUE]"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              AXIS: {
                type: Scratch.ArgumentType.STRING,
                menu: "AXIS",
                defaultValue: "x",
              },
              VALUE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
            },
          },
          "---",
          {
            opcode: "setCharRotation",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [INDEX] rotation to [DEG] degrees"
            ),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              DEG: {
                type: Scratch.ArgumentType.ANGLE,
                defaultValue: 0,
              },
            },
          },
          {
            opcode: "changeCharRotation",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "change character [INDEX] rotation by [DEG] degrees"
            ),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              DEG: {
                type: Scratch.ArgumentType.ANGLE,
                defaultValue: 0,
              },
            },
          },
          "---",
          {
            opcode: "setCharScale",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set character [INDEX] scale to [PCT] %"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              PCT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 100,
              },
            },
          },
          {
            opcode: "setCharacterDimensions",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [INDEX] dimension offsets x [X] y [Y]"
            ),
            arguments: {
              INDEX: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 },
              X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            },
          },
          {
            opcode: "changeCharacterDimensions",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "change character [INDEX] dimension offsets by x [X] y [Y]"
            ),
            arguments: {
              INDEX: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 },
              X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
            },
          },
          {
            opcode: "setCharOpacity",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set character [INDEX] opacity to [PCT] %"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              PCT: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 100,
              },
            },
          },
          "---",
          {
            opcode: "setCharColor",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set character [INDEX] color to [COLOR]"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              COLOR: {
                type: Scratch.ArgumentType.COLOR,
              },
            },
          },
          {
            opcode: "clearCharColor",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("clear character [INDEX] color override"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
            },
          },
          {
            opcode: "setCharEffect",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [INDEX] [EFFECT] effect to [VALUE]"
            ),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              EFFECT: {
                type: Scratch.ArgumentType.STRING,
                menu: "EFFECT",
                defaultValue: "whirl",
              },
              VALUE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 50,
              },
            },
          },
          "---",
          {
            opcode: "animateChar",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "animate character [INDEX] [PROPERTY] to [VALUE] over [SECS] secs easing [EASING] [DIRECTION]"
            ),
            hideFromPalette: true,
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              PROPERTY: {
                type: Scratch.ArgumentType.STRING,
                menu: "ANIMATE_PROPERTY",
                defaultValue: "y",
              },
              VALUE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
              SECS: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              EASING: {
                type: Scratch.ArgumentType.STRING,
                menu: "EASING",
                defaultValue: "linear",
              },
              DIRECTION: {
                type: Scratch.ArgumentType.STRING,
                menu: "EASING_DIRECTION",
                defaultValue: "out",
              },
            },
          },
          {
            opcode: "animateCharNew",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "animate character [INDEX] [PROPERTY] to [VALUE] over [SECS] secs easing [EASING] [DIRECTION] and [WAIT]"
            ),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              PROPERTY: {
                type: Scratch.ArgumentType.STRING,
                menu: "ANIMATE_PROPERTY",
                defaultValue: "y",
              },
              VALUE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
              SECS: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              EASING: {
                type: Scratch.ArgumentType.STRING,
                menu: "EASING",
                defaultValue: "linear",
              },
              DIRECTION: {
                type: Scratch.ArgumentType.STRING,
                menu: "EASING_DIRECTION",
                defaultValue: "out",
              },
              WAIT: {
                type: Scratch.ArgumentType.STRING,
                menu: "WAIT_MODE",
                defaultValue: "don't wait",
              },
            },
          },
          {
            opcode: "stopCharAnimations",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("stop animations for character [INDEX]"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
            },
          },
          {
            opcode: "onCharAnimationFinished",
            blockType: Scratch.BlockType.EVENT,
            isEdgeActivated: false,
            shouldRestartExistingThreads: false,
            text: Scratch.translate("when a character animation finishes"),
          },
          "---",
          {
            opcode: "resetCharTransform",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("reset character [INDEX] transform"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
            },
          },
          {
            opcode: "resetAllCharTransforms",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("reset all character transforms"),
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Character Style"),
          },
          {
            opcode: "getCharacterStyle",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("style of character [INDEX] as JSON"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
            },
          },
          {
            opcode: "setCharacterStyle",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set style of character [INDEX] to JSON [STYLE]"
            ),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              STYLE: {
                type: Scratch.ArgumentType.STRING,
                defaultValue:
                  '{"color":"#9966ff","bold":false,"italic":false,"underline":false,"strike":false,"size":32,"font":"Handwriting","tags":[]}',
              },
            },
          },
          {
            opcode: "resetCharacterStyle",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("reset style of character [INDEX]"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
            },
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Character Mask"),
          },
          {
            opcode: "setCharacterMaskTiling",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("set sprite mask tiling to [TILING]"),
            arguments: {
              TILING: {
                type: Scratch.ArgumentType.STRING,
                menu: "MASK_TILING",
                defaultValue: maskTilingDefault,
              },
            },
          },
          "---",
          {
            opcode: "setCharacterMask",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [START] to [END] mask to costume [COSTUME]"
            ),
            arguments: {
              START: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              END: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              COSTUME: {
                type: Scratch.ArgumentType.STRING,
                menu: "MASK_COSTUME",
              },
            },
          },
          "---",
          {
            opcode: "setCharacterMaskCoverage",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [START] to [END] mask coverage to [COVERAGE] %"
            ),
            arguments: {
              START: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              END: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              COVERAGE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 100,
              },
            },
          },
          {
            opcode: "setCharacterMaskDirection",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [START] to [END] mask direction to [DIRECTION]"
            ),
            arguments: {
              START: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              END: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              DIRECTION: {
                type: Scratch.ArgumentType.STRING,
                menu: "WIPE_DIRECTION",
              },
            },
          },
          {
            opcode: "setCharacterMaskSeamless",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [START] to [END] mask seamless [SEAMLESS]"
            ),
            arguments: {
              START: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              END: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              SEAMLESS: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
              },
            },
          },
          "---",
          {
            opcode: "setCharacterMaskOpacity",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [START] to [END] mask opacity to [OPACITY] %"
            ),
            arguments: {
              START: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              END: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              OPACITY: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 100,
              },
            },
          },
          {
            opcode: "setCharacterMaskBlur",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [START] to [END] mask blur to [BLUR]"
            ),
            arguments: {
              START: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              END: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              BLUR: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 2,
              },
            },
          },
          "---",
          {
            opcode: "setCharacterMaskPosition",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [START] to [END] mask position to x [X] y [Y]"
            ),
            arguments: {
              START: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              END: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              X: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
              Y: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
            },
          },
          {
            opcode: "changeCharacterMaskPosition",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "change character [START] to [END] mask position by x [X] y [Y]"
            ),
            arguments: {
              START: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              END: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              X: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
              Y: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
            },
          },
          {
            opcode: "setCharacterMaskZoom",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [START] to [END] mask zoom to [ZOOM] %"
            ),
            arguments: {
              START: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              END: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              ZOOM: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 100,
              },
            },
          },
          {
            opcode: "setCharacterMaskRotation",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate(
              "set character [START] to [END] mask rotation to [ROTATION]"
            ),
            arguments: {
              START: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              END: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              ROTATION: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
            },
          },
          "---",
          {
            opcode: "clearCharacterMask",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("clear character [START] to [END] mask"),
            arguments: {
              START: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              END: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
            },
          },
          {
            opcode: "clearAllCharacterMasks",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("clear all character masks"),
          },
          {
            opcode: "characterHasMask",
            blockType: Scratch.BlockType.BOOLEAN,
            text: Scratch.translate("character [INDEX] has a mask?"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
            },
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Performance"),
          },
          {
            opcode: "setPerformanceEnabled",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("performance report [ENABLED]"),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "off",
              },
            },
          },
          {
            opcode: "resetPerformance",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("reset performance stats"),
          },
          {
            opcode: "getPerformanceReport",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("performance report"),
          },
          {
            opcode: "setGlyphWorkerEnabledBlock",
            blockType: Scratch.BlockType.COMMAND,
            text: Scratch.translate("glyph worker [ENABLED]"),
            arguments: {
              ENABLED: {
                type: Scratch.ArgumentType.STRING,
                menu: "ONOFF",
                defaultValue: "on",
              },
            },
          },
          {
            opcode: "getGlyphWorkerStatusBlock",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("glyph worker status"),
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Text Info"),
          },
          {
            opcode: "getCharX",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("x position of character [INDEX]"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
            },
          },
          {
            opcode: "getCharY",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("y position of character [INDEX]"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
            },
          },
          {
            opcode: "getCharAt",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("character [INDEX] of the text"),
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
            },
          },
          {
            opcode: "getCharDimension",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("character [INDEX] [DIMENSION]"),
            disableMonitor: true,
            arguments: {
              INDEX: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
              DIMENSION: {
                type: Scratch.ArgumentType.STRING,
                menu: "DIMENSION",
                defaultValue: "width",
              },
            },
          },
          "---",
          {
            opcode: "getCharCount",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("number of characters"),
          },
          {
            opcode: "getPlainText",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("displayed text (no markup)"),
          },
          {
            opcode: "getFinalText",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("total final text (no markup)"),
          },
          {
            opcode: "getTotalText",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("total text (including markup)"),
          },
          {
            opcode: "getExactTextWidth",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("text width"),
            disableMonitor: true,
          },
          {
            opcode: "getExactTextHeight",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("text height"),
            disableMonitor: true,
          },
          {
            blockType: Scratch.BlockType.LABEL,
            text: Scratch.translate("Markup Helpers"),
          },
          {
            opcode: "minLineFontSizeMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("minimum line font size [SIZE]"),
            arguments: {
              SIZE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 48,
              },
            },
          },
          "---",
          {
            opcode: "fontMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("font [TEXT] as [FONT]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "different",
              },
              FONT: {
                type: Scratch.ArgumentType.STRING,
                menu: "FONT",
                defaultValue: handwritingId,
              },
            },
          },
          {
            opcode: "sizeMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("size [TEXT] as [SIZE]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "BIG",
              },
              SIZE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 48,
              },
            },
          },
          {
            opcode: "styleMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("style [TEXT] as [STYLE]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "important",
              },
              STYLE: {
                type: Scratch.ArgumentType.STRING,
                menu: "STYLE",
                defaultValue: "bold",
              },
            },
          },
          "---",
          {
            opcode: "colorMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("color [TEXT] as [COLOR]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "rainbow",
              },
              COLOR: {
                type: Scratch.ArgumentType.COLOR,
              },
            },
          },
          {
            opcode: "gradientMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate(
              "gradient [TEXT] with colors [COLORS] as [TYPE] at angle [ANGLE]"
            ),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "sunset",
              },
              COLORS: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "#ff7e5f,#feb47b",
              },
              TYPE: {
                type: Scratch.ArgumentType.STRING,
                menu: "GRADIENT_TYPE",
                defaultValue: gradientTypeLinear,
              },
              ANGLE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
            },
          },
          "---",
          {
            opcode: "shadowMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate(
              "shadow [TEXT] with color [COLOR] opacity [OPACITY] % blur [BLUR] offset x [OFFSET_X] y [OFFSET_Y]"
            ),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "dramatic",
              },
              COLOR: {
                type: Scratch.ArgumentType.COLOR,
              },
              OPACITY: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 50,
              },
              BLUR: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 8,
              },
              OFFSET_X: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
              OFFSET_Y: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
            },
          },
          {
            opcode: "borderMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate(
              "border [TEXT] with color [COLOR] opacity [OPACITY] % size [SIZE]"
            ),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "outlined",
              },
              COLOR: {
                type: Scratch.ArgumentType.COLOR,
              },
              OPACITY: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 100,
              },
              SIZE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 2,
              },
            },
          },
          {
            opcode: "blurMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("blur [TEXT] by [INTENSITY] %"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "hazy",
              },
              INTENSITY: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 50,
              },
            },
          },
          {
            opcode: "effectMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("apply [EFFECT] effect [VALUE] to [TEXT]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "twisted",
              },
              EFFECT: {
                type: Scratch.ArgumentType.STRING,
                menu: "EFFECT",
                defaultValue: "whirl",
              },
              VALUE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 50,
              },
            },
          },
          {
            opcode: "layerMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("layer [TEXT] on layer [LAYER]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "on top",
              },
              LAYER: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1,
              },
            },
          },
          "---",
          {
            opcode: "arrangeMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("arrange [TEXT] using shape code [CODE]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "ARRANGE",
              },
              CODE: {
                type: Scratch.ArgumentType.STRING,
                defaultValue:
                  "100*cos(i*2*pi/max(n,1))|100*sin(i*2*pi/max(n,1))",
              },
            },
          },
          {
            opcode: "arrangementCodePreset",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("shape code preset [SHAPE] size [SIZE]"),
            arguments: {
              SHAPE: {
                type: Scratch.ArgumentType.STRING,
                menu: "ARRANGEMENT_SHAPE",
                defaultValue: "circle",
              },
              SIZE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 100,
              },
            },
          },
          {
            opcode: "dimensionsMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate(
              "dimensions of [TEXT] offset by x [X] and y [Y]"
            ),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "stretched text",
              },
              X: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
              Y: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
            },
          },
          {
            opcode: "perspectiveMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate(
              "perspective [TEXT] to x [X] y [Y] rotation [ROTATION] scale [SCALE] %"
            ),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "PERSPECTIVE",
              },
              X: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
              Y: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
              ROTATION: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0,
              },
              SCALE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 45,
              },
            },
          },
          "---",
          {
            opcode: "tagMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("tag [TEXT] as [TAG]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "wobble",
              },
              TAG: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "shake",
              },
            },
          },
          {
            opcode: "tagDataMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("tag [TEXT] as [TAG] with data [DATA]"),
            arguments: {
              TEXT: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "wobble",
              },
              TAG: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "shake",
              },
              DATA: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: "hello",
              },
            },
          },
          {
            opcode: "waitMarkup",
            blockType: Scratch.BlockType.REPORTER,
            text: Scratch.translate("wait [SECONDS] seconds"),
            arguments: {
              SECONDS: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 0.5,
              },
            },
          },
        ],
        menus: {
          ONOFF: {
            items: ["on", "off"],
          },
          TEXT_RESOLUTION: {
            items: renderResolutionModes,
          },
          SPRITE_TEXT_RESOLUTION: {
            items: ["global", ...renderResolutionModes],
          },
          TEXT_RESOLUTION_TARGET: {
            items: "getTextResolutionTargetMenuItems",
          },
          EMOJI_MODE: {
            items: ["colored", "native"],
          },
          ALIGN: {
            items: ["left", "center", "right", "justify"],
          },
          VERTICAL_ANCHOR: {
            items: ["top", "center", "bottom"],
          },
          STYLE: {
            items: ["bold", "italic", "underline", "strikethrough"],
          },
          GRADIENT_TYPE: {
            items: [gradientTypeLinear, gradientTypeRadial, gradientTypeConic],
          },
          ARRANGEMENT_SHAPE: {
            items: ["circle", "square", "line", "wave", "spiral"],
          },
          TYPING_GROUP: {
            items: ["default", "symbols", "punctuation", "numbers"],
          },
          FONT: {
            items: "getFontMenuItems",
            isTypeable: true,
            acceptText: true,
          },
          ICON_SIZE: {
            items: ["default"],
            isTypeable: true,
            acceptText: true,
          },
          SPRITE: {
            items: "getSpriteMenuItems",
          },
          MASK_COSTUME: {
            items: "getMaskCostumeMenuItems",
          },
          IMAGE_COSTUME: {
            items: "getImageCostumeMenuItems",
          },
          WIPE_DIRECTION: {
            items: [
              wipeDirectionBottomUp,
              wipeDirectionLeftRight,
              wipeDirectionUpDown,
              wipeDirectionRightLeft,
            ],
          },
          MASK_TILING: {
            items: maskTilingNames,
          },
          AXIS: {
            items: ["x", "y"],
          },
          ANIMATE_PROPERTY: {
            items: ["x", "y", "rotation", "opacity", "scale"],
          },
          EASING: {
            items: [
              "linear",
              "sine",
              "quad",
              "cubic",
              "quart",
              "quint",
              "expo",
              "circ",
              "back",
              "elastic",
              "bounce",
            ],
          },
          EASING_DIRECTION: {
            items: ["in", "out", "in out"],
          },
          WAIT_MODE: {
            items: ["wait", "don't wait"],
          },
          DIMENSION: {
            items: ["width", "height"],
          },
          EFFECT: {
            items: effectNames,
          },
        },
      };
    }

    setPerformanceEnabled(args, util) {
      this.setPerfEnabled(args.ENABLED === "on");
    }

    resetPerformance(args, util) {
      this.resetPerf();
    }

    getPerformanceReport(args, util) {
      return JSON.stringify(this.getPerfReport());
    }

    setGlyphWorkerEnabledBlock(args, util) {
      this.setGlyphWorkerEnabled(args.ENABLED === "on");
    }

    getGlyphWorkerStatusBlock(args, util) {
      return JSON.stringify(this.getGlyphWorkerStatus());
    }

    setText(args, util) {
      const state = getState(util.target);
      const frame = util.stackFrame;

      if (frame.irisStages === undefined) {
        const text = decodeInlineEscapes(args.TEXT);
        state.totalRawText = text;
        state.finalText = stripMarkup(text);
        state.visible = true;
        if (state.resetCharTransformsOnText)
          resetCharacterTransformsState(state);
        clearTypingBox(state);
        frame.irisStages = splitWaitStages(text);
        frame.irisStageIndex = 0;
        frame.irisToken = ++state.revealToken;
        frame.irisWaitUntil = null;
      }

      if (state.revealToken !== frame.irisToken) return;

      if (frame.irisWaitUntil !== null) {
        if (Date.now() < frame.irisWaitUntil) {
          util.yieldTick();
          return;
        }
        frame.irisWaitUntil = null;
      }

      const stage = frame.irisStages[frame.irisStageIndex];
      if (state.rawText !== stage.text) {
        state.rawText = stage.text;
        state.paintDirty = true;
      }
      if (state.paintDirty || !state.hasPaintedOnce) {
        scheduleTextRender(util.target);
      }

      frame.irisStageIndex++;
      if (frame.irisStageIndex >= frame.irisStages.length) return;

      frame.irisWaitUntil = Date.now() + stage.waitAfter * 1000;
      util.yieldTick();
    }

    _appendText(args, util, appendLine) {
      const state = getState(util.target);
      const frame = util.stackFrame;

      if (frame.irisStages === undefined) {
        const text = decodeInlineEscapes(args.TEXT);
        const existingText = state.visible ? state.rawText : "";
        const linePrefix = appendLine && existingText ? "\n" : "";
        const prefix = existingText + linePrefix;
        if (state.resetCharTransformsOnText)
          resetCharacterTransformsState(state);
        state.revealToken++;
        state.typingControl = null;
        state.isTyping = false;
        clearTypingBox(state);
        state.totalRawText = prefix + text;
        state.finalText = stripMarkup(state.totalRawText);
        state.visible = true;
        frame.irisStages = splitWaitStages(text);
        frame.irisStageIndex = 0;
        frame.irisToken = state.revealToken;
        frame.irisWaitUntil = null;
        frame.irisExistingText = prefix;
      }

      if (state.revealToken !== frame.irisToken) return;

      if (frame.irisWaitUntil !== null) {
        if (Date.now() < frame.irisWaitUntil) {
          util.yieldTick();
          return;
        }
        frame.irisWaitUntil = null;
      }

      const stage = frame.irisStages[frame.irisStageIndex];
      const rawText = frame.irisExistingText + stage.text;
      if (state.rawText !== rawText) {
        state.rawText = rawText;
        state.paintDirty = true;
        state.paintFingerprint = null;
      }
      if (state.paintDirty || !state.hasPaintedOnce) {
        scheduleTextRender(util.target);
      }

      frame.irisStageIndex++;
      if (frame.irisStageIndex >= frame.irisStages.length) return;

      frame.irisWaitUntil = Date.now() + stage.waitAfter * 1000;
      util.yieldTick();
    }

    addLine(args, util) {
      this._appendText(args, util, true);
    }

    appendText(args, util) {
      this._appendText(args, util, false);
    }

    _typeText(args, util, appendLine, appendExisting) {
      const state = getState(util.target);
      const frame = util.stackFrame;

      if (frame.irisTypingSteps === undefined) {
        const text = decodeInlineEscapes(args.TEXT);
        const existingText =
          appendExisting && state.visible ? state.rawText : "";
        const linePrefix = appendLine && existingText ? "\n" : "";
        state.rawText = existingText + linePrefix;
        const fullRawText = state.rawText + text;
        state.typingFullRaw = appendExisting ? null : fullRawText;
        state.totalRawText = fullRawText;
        state.finalText = stripMarkup(fullRawText);
        state.visible = true;
        if (state.resetCharTransformsOnText)
          resetCharacterTransformsState(state);
        state.revealToken++;
        state.typingControl = null;
        if (appendExisting) clearTypingBox(state);
        else state.typingBoxKey = null;
        frame.irisTypingSteps = splitTypingSteps(text);
        frame.irisTypingStepIndex = 0;
        frame.irisTypingCharIndex = stripMarkup(
          existingText + linePrefix
        ).length;
        frame.irisTypedText = state.rawText;
        frame.irisTypingToken = state.revealToken;
        frame.irisTypingWaitUntil = null;
        state.isTyping = true;
      }

      if (state.revealToken !== frame.irisTypingToken) return;

      if (state.typingControl === "stop") {
        state.typingControl = null;
        state.totalRawText = state.rawText;
        state.finalText = stripMarkup(state.rawText);
        clearTypingBox(state);
        schedulePaint(util.target, state);
        state.isTyping = false;
        return;
      }

      if (state.typingControl === "skip") {
        while (frame.irisTypingStepIndex < frame.irisTypingSteps.length) {
          frame.irisTypedText +=
            frame.irisTypingSteps[frame.irisTypingStepIndex++].content;
        }
        state.rawText = frame.irisTypedText;
        state.typingControl = null;
        clearTypingBox(state);
        schedulePaint(util.target, state);
        state.isTyping = false;
        startTypingFinishedHat(util.target);
        return;
      }

      if (frame.irisTypingWaitUntil !== null) {
        if (Date.now() < frame.irisTypingWaitUntil) {
          util.yieldTick();
          return;
        }
        frame.irisTypingWaitUntil = null;
      }

      while (frame.irisTypingStepIndex < frame.irisTypingSteps.length) {
        const step = frame.irisTypingSteps[frame.irisTypingStepIndex++];
        if (step.wait !== undefined) {
          if (step.wait > 0) {
            frame.irisTypingWaitUntil = Date.now() + step.wait * 1000;
            util.yieldTick();
            return;
          }
          continue;
        }
        frame.irisTypedText += step.content;
        if (step.image) {
          state.rawText = frame.irisTypedText;
          schedulePaint(util.target, state);
          frame.irisTypingCharIndex++;
          continue;
        }
        if (step.char === null) continue;

        state.rawText = frame.irisTypedText;
        schedulePaint(util.target, state);
        startTypingCharacterHat(
          util.target,
          step.char,
          frame.irisTypingCharIndex++
        );

        const delay = Math.max(
          0,
          Scratch.Cast.toNumber(typingDelayForCharacter(state, step.char))
        );
        if (delay > 0) {
          frame.irisTypingWaitUntil = Date.now() + delay * 1000;
          util.yieldTick();
          return;
        }
      }

      state.rawText = frame.irisTypedText;
      clearTypingBox(state);
      schedulePaint(util.target, state);
      state.isTyping = false;
      startTypingFinishedHat(util.target);
    }

    typeText(args, util) {
      this._typeText(args, util, false, false);
    }

    typeNewLine(args, util) {
      this._typeText(args, util, true, true);
    }

    typeAppendText(args, util) {
      this._typeText(args, util, false, true);
    }

    skipTyping(args, util) {
      getState(util.target).typingControl = "skip";
    }

    stopTyping(args, util) {
      getState(util.target).typingControl = "stop";
    }

    isTyping(args, util) {
      return !!getState(util.target).isTyping;
    }

    clearText(args, util) {
      clearTarget(util.target);
    }

    renderNow(args, util) {
      const state = getState(util.target);
      if (!state.visible) return;
      if (!state.paintDirty && !pendingRenderTargets.has(util.target)) return;
      return flushRenderIfDirty(util.target);
    }

    setBaseColor(args, util) {
      const state = getState(util.target);
      const color = Scratch.Cast.toString(args.COLOR);
      if (state.baseStyle.color === color) return;
      state.baseStyle.color = color;
      schedulePaint(util.target, state);
    }

    setBaseSize(args, util) {
      const state = getState(util.target);
      const size = Math.max(1, Scratch.Cast.toNumber(args.SIZE));
      if (state.baseStyle.size === size) return;
      state.baseStyle.size = size;
      schedulePaint(util.target, state);
    }

    setFont(args, util) {
      const state = getState(util.target);
      const requested = Scratch.Cast.toString(args.FONT);
      const font =
        requested === randomId
          ? randomFontOtherThan(state.baseStyle.font)
          : requested;
      if (state.baseStyle.font === font) return;
      state.baseStyle.font = font;
      schedulePaint(util.target, state);
    }

    getFontMenuItems() {
      return buildFontMenuItems();
    }

    getKerningValues(args, util) {
      const glyphs = Array.from(Scratch.Cast.toString(args.GLYPHS));
      if (glyphs.length < 2) return "[]";

      const style = getState(util.target).baseStyle;
      const fontStyle = shapingFontStyle(style);
      const fontId = fontIdFromCss(fontStyle["font-family"]);
      if (fontId) ensureDocumentFont(fontId);

      const faces = fontId
        ? resolveFontKerningFaces(
            fontId,
            fontStyle["font-weight"],
            fontStyle["font-style"]
          )
        : null;

      const values = [];
      for (let i = 1; i < glyphs.length; i++) {
        const previous = glyphs[i - 1];
        const current = glyphs[i];
        let value = 0;

        if (previous !== "\n" && current !== "\n" && faces !== null) {
          const previousCodePoint = singleSimpleCodePoint(previous);
          const currentCodePoint = singleSimpleCodePoint(current);
          if (previousCodePoint >= 0 && currentCodePoint >= 0) {
            const pairInfo = lookupFontKerningPair(
              faces,
              previousCodePoint,
              currentCodePoint
            );
            if (pairInfo) value = pairInfo.kernEm * style.size;
          }
        }

        values.push(value);
      }
      return JSON.stringify(values);
    }

    getSpriteMenuItems() {
      const items = [
        {
          text: "myself",
          value: "_myself_",
        },
      ];
      const names = new Set();
      for (const target of runtime.targets) {
        if (target.isStage || target.isOriginal === false) continue;
        const name = target.getName();
        if (!names.has(name)) {
          names.add(name);
          items.push({
            text: name,
            value: name,
          });
        }
      }
      return items;
    }

    getTextResolutionTargetMenuItems() {
      return [
        { text: "global", value: "_global_" },
        ...this.getSpriteMenuItems(),
      ];
    }

    getTextResolution(args, util) {
      const targetName = Scratch.Cast.toString(args.TARGET);
      if (targetName === "_global_") return globalTextResolution;
      const target = resolveSpriteTarget(targetName, util);
      if (!target) return "";
      const state = getState(target);
      return state.renderResolution === "global"
        ? globalTextResolution
        : state.renderResolution;
    }

    getTextImageURI(args, util) {
      const sprite = Scratch.Cast.toString(args.SPRITE);
      const target = resolveSpriteTarget(sprite, util);
      if (!target) return "";
      const state = target.getCustomState(stateKey);
      if (!state || !state.visible) return "";
      if (state.paintDirty || pendingRenderTargets.has(target)) {
        return whenTextPainted(target, state).then(() =>
          textImageDataURI(state)
        );
      }
      return textImageDataURI(state);
    }

    getMaskCostumeMenuItems() {
      const items = [];
      const seen = new Set();
      for (const target of runtime.targets) {
        if (target.isOriginal === false) continue;
        const targetName = target.isStage ? "Stage" : target.getName();
        const names = target.getCostumes().map((costume) => costume.name);
        for (const costumeName of names) {
          const value = targetName + ": " + costumeName;
          if (seen.has(value)) continue;
          seen.add(value);
          items.push({
            text: value,
            value,
          });
        }
      }
      if (!items.length) {
        items.push({
          text: "(no costumes found)",
          value: "",
        });
      }
      return items;
    }

    getImageCostumeMenuItems() {
      return this.getMaskCostumeMenuItems().map((item) => {
        if (!item.value) return item;
        const separator = item.value.indexOf(": ");
        return {
          text: item.value,
          value:
            item.value.slice(0, separator) +
            ":" +
            item.value.slice(separator + 2),
        };
      });
    }

    setImageEntry(args) {
      const name = Scratch.Cast.toString(args.NAME).trim();
      const reference = Scratch.Cast.toString(args.COSTUME).trim();
      const parts = imageReferenceParts(reference);
      if (
        !name ||
        /[{}]/.test(name) ||
        !parts ||
        !findCostumeByRef(parts.targetName, parts.costumeName)
      )
        return;
      if (
        !Object.prototype.hasOwnProperty.call(globalImageDictionary, name) &&
        Object.keys(globalImageDictionary).length >= 6400
      )
        return;
      const canonicalReference = parts.targetName + ":" + parts.costumeName;
      globalImageDictionary[name] = canonicalReference;
      const image = requestImageCharacter(canonicalReference);
      if (!image.canvas) return;
      for (const target of runtime.targets || []) {
        const state = target.getCustomState(stateKey);
        if (state && state.visible) {
          state.shapeKey = null;
          state.layout = null;
          schedulePaint(target, state);
        }
      }
    }

    removeImageEntry(args) {
      const name = Scratch.Cast.toString(args.NAME).trim();
      if (!Object.prototype.hasOwnProperty.call(globalImageDictionary, name))
        return;
      delete globalImageDictionary[name];
      globalImageSizes.delete(name);
      imageCharacterTokens.clear();
      for (const target of runtime.targets || []) {
        const state = target.getCustomState(stateKey);
        if (state && state.visible) {
          state.shapeKey = null;
          state.layout = null;
          schedulePaint(target, state);
        }
      }
    }

    setImageEntrySize(args) {
      const name = Scratch.Cast.toString(args.NAME).trim();
      if (!Object.prototype.hasOwnProperty.call(globalImageDictionary, name))
        return;
      const percent = clampImagePercent(Scratch.Cast.toNumber(args.SIZE));
      if (globalImageSizes.get(name) === percent) return;
      globalImageSizes.set(name, percent);
      refreshImageTexts();
    }

    setDefaultImageSize(args) {
      const percent = clampImagePercent(Scratch.Cast.toNumber(args.SIZE));
      if (globalDefaultImageSize === percent) return;
      globalDefaultImageSize = percent;
      refreshImageTexts();
    }

    setImageSmoothing(args) {
      const smoothing =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
      if (globalImageSmoothing === smoothing) return;
      globalImageSmoothing = smoothing;
      refreshImageCharacterCache();
    }

    imageMarkup(args) {
      const name = Scratch.Cast.toString(args.NAME).trim();
      if (!name || /[{}]/.test(name)) return "";
      const size = parseImageSizeInput(args.SIZE);
      return size === null ? `{${name}}` : `{${name}=${size}}`;
    }

    exportImageDictionary() {
      return JSON.stringify({
        version: 1,
        images: Object.assign({}, globalImageDictionary),
        sizes: Object.fromEntries(globalImageSizes),
        defaultSize: globalDefaultImageSize,
        imageSmoothing: globalImageSmoothing,
      });
    }

    applyImageDictionary(args) {
      let input = args.JSON;
      if (typeof input === "string") {
        try {
          input = JSON.parse(input);
        } catch (e) {
          return;
        }
      }
      if (
        !input ||
        typeof input !== "object" ||
        Array.isArray(input) ||
        !input.images ||
        typeof input.images !== "object" ||
        Array.isArray(input.images)
      )
        return;
      globalImageSmoothing =
        typeof input.imageSmoothing === "boolean" ? input.imageSmoothing : true;
      const next = {};
      for (const name of Object.keys(input.images)) {
        const parts =
          typeof input.images[name] === "string"
            ? imageReferenceParts(input.images[name])
            : null;
        if (
          !name ||
          /[{}]/.test(name) ||
          !parts ||
          !findCostumeByRef(parts.targetName, parts.costumeName)
        )
          continue;
        next[name] = parts.targetName + ":" + parts.costumeName;
        if (Object.keys(next).length >= 6400) break;
      }
      globalImageDictionary = next;
      globalImageSizes.clear();
      if (
        input.sizes &&
        typeof input.sizes === "object" &&
        !Array.isArray(input.sizes)
      ) {
        for (const name of Object.keys(input.sizes)) {
          if (!Object.prototype.hasOwnProperty.call(next, name)) continue;
          if (
            typeof input.sizes[name] === "number" &&
            !Number.isNaN(input.sizes[name])
          ) {
            globalImageSizes.set(name, clampImagePercent(input.sizes[name]));
          }
        }
      }
      if (
        typeof input.defaultSize === "number" &&
        !Number.isNaN(input.defaultSize)
      ) {
        globalDefaultImageSize = clampImagePercent(input.defaultSize);
      }
      imageCharacterTokens.clear();
      imageTokenRegistry.clear();
      imageCharacterCache.clear();
      for (const target of runtime.targets || []) {
        const state = target.getCustomState(stateKey);
        if (state && state.visible) {
          state.shapeKey = null;
          state.layout = null;
          schedulePaint(target, state);
        }
      }
    }

    exportSettings(args, util) {
      return exportTextSettings(getState(util.target));
    }

    applyExportSettings(args, util) {
      let settings = args.SETTINGS;
      if (typeof settings === "string") {
        try {
          settings = JSON.parse(settings);
        } catch (e) {
          return;
        }
      }
      if (!settings || typeof settings !== "object" || Array.isArray(settings))
        return;
      const sprite = Scratch.Cast.toString(args.SPRITE);
      const target = resolveSpriteTarget(sprite, util);
      if (!target || !applyTextSettings(getState(target), settings)) return;
      schedulePaint(target, getState(target));
    }

    setAlign(args, util) {
      const state = getState(util.target);
      const align = Scratch.Cast.toString(args.ALIGN).toLowerCase();
      if (
        align !== "left" &&
        align !== "center" &&
        align !== "right" &&
        align !== "justify"
      )
        return;
      if (state.align === align) return;
      state.align = align;
      schedulePaint(util.target, state);
    }

    setSmoothing(args, util) {
      const state = getState(util.target);
      const smoothing =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
      if (state.smoothing === smoothing) return;
      state.smoothing = smoothing;
      schedulePaint(util.target, state);
    }

    setGlobalTextResolution(args, util) {
      const resolution = Scratch.Cast.toString(args.RESOLUTION).toLowerCase();
      if (
        !renderResolutionModes.includes(resolution) ||
        globalTextResolution === resolution
      )
        return;
      globalTextResolution = resolution;
      for (const target of runtime.targets || []) {
        const state = target.getCustomState(stateKey);
        if (
          state &&
          state.visible &&
          (!state.renderResolution || state.renderResolution === "global")
        )
          schedulePaint(target, state);
      }
    }

    setTextResolutionForSprite(args, util) {
      const sprite = Scratch.Cast.toString(args.SPRITE);
      const target = resolveSpriteTarget(sprite, util);
      if (!target) return;
      const resolution = Scratch.Cast.toString(args.RESOLUTION).toLowerCase();
      if (!["global", ...renderResolutionModes].includes(resolution)) return;
      const state = getState(target);
      if (state.renderResolution === resolution) return;
      state.renderResolution = resolution;
      schedulePaint(target, state);
    }

    setMasksToStageCoordinates(args, util) {
      const state = getState(util.target);
      const enabled =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
      if (state.mapMasksToStageCoordinates === enabled) return;
      state.mapMasksToStageCoordinates = enabled;
      schedulePaint(util.target, state);
    }

    setSmoothingForThisSprite(args, util) {
      const sprite = Scratch.Cast.toString(args.SPRITE);
      const target = resolveSpriteTarget(sprite, util);
      if (!target) return;
      const state = getState(target);
      const smoothing =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
      if (state.smoothing === smoothing) return;
      state.smoothing = smoothing;
      schedulePaint(target, state);
    }

    setOffscreenCulling(args, util) {
      const state = getState(util.target);
      const enabled =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
      if (state.cullOffscreen === enabled) return;
      state.cullOffscreen = enabled;
      state.cullRegion = null;
      if (enabled) ensurePreDrawHook();
      schedulePaint(util.target, state);
    }

    setEmojiMode(args, util) {
      const state = getState(util.target);
      const mode =
        Scratch.Cast.toString(args.MODE).toLowerCase() === "native" ? 2 : 1;
      if (state.emojiMode === mode) return;
      state.emojiMode = mode;
      schedulePaint(util.target, state);
    }

    setGrowDownwardOnly(args, util) {
      const state = getState(util.target);
      const enabled =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
      const anchor = enabled ? "line" : "center";
      if (state.verticalAnchor === anchor && state.verticalAnchorLine === 1)
        return;
      state.verticalAnchor = anchor;
      state.verticalAnchorLine = 1;
      schedulePaint(util.target, state);
    }

    setVerticalTextAnchor(args, util) {
      const state = getState(util.target);
      const anchor = Scratch.Cast.toString(args.ANCHOR).toLowerCase();
      if (!["top", "center", "bottom"].includes(anchor)) return;
      if (state.verticalAnchor === anchor) return;
      state.verticalAnchor = anchor;
      schedulePaint(util.target, state);
    }

    setVerticalAnchorLine(args, util) {
      const state = getState(util.target);
      const line = Math.round(Scratch.Cast.toNumber(args.LINE)) || 1;
      if (state.verticalAnchor === "line" && state.verticalAnchorLine === line)
        return;
      state.verticalAnchor = "line";
      state.verticalAnchorLine = line;
      schedulePaint(util.target, state);
    }

    setTypingSpeed(args, util) {
      const state = getState(util.target);
      const group = Scratch.Cast.toString(args.GROUP);
      if (!_hasOwn.call(state.typingSpeeds, group)) return;
      state.typingSpeeds[group] = Math.max(
        0,
        Scratch.Cast.toNumber(args.SECONDS)
      );
    }

    setAllTypingSpeeds(args, util) {
      const state = getState(util.target);
      const seconds = Math.max(0, Scratch.Cast.toNumber(args.SECONDS));
      for (const group in state.typingSpeeds) {
        if (_hasOwn.call(state.typingSpeeds, group)) {
          state.typingSpeeds[group] = seconds;
        }
      }
    }

    setCustomTypingSpeed(args, util) {
      const state = getState(util.target);
      const delay = Math.max(0, Scratch.Cast.toNumber(args.SECONDS));
      for (const char of splitGraphemes(Scratch.Cast.toString(args.CHARS))) {
        state.customTypingSpeeds[char] = delay;
      }
    }

    setMaxWidth(args, util) {
      const state = getState(util.target);
      const width = Scratch.Cast.toNumber(args.WIDTH);
      if (state.maxWidth === width) return;
      state.maxWidth = width;
      schedulePaint(util.target, state);
    }

    setMaxHeight(args, util) {
      const state = getState(util.target);
      const height = Scratch.Cast.toNumber(args.HEIGHT);
      if (state.maxHeight === height) return;
      state.maxHeight = height;
      schedulePaint(util.target, state);
    }

    setMaxDimensions(args, util) {
      const state = getState(util.target);
      const width = Scratch.Cast.toNumber(args.WIDTH);
      const height = Scratch.Cast.toNumber(args.HEIGHT);
      if (state.maxWidth === width && state.maxHeight === height) return;
      state.maxWidth = width;
      state.maxHeight = height;
      schedulePaint(util.target, state);
    }

    clearMaxDimensions(args, util) {
      const state = getState(util.target);
      if (state.maxWidth == null && state.maxHeight == null) return;
      state.maxWidth = null;
      state.maxHeight = null;
      schedulePaint(util.target, state);
    }

    setWordWrap(args, util) {
      const state = getState(util.target);
      const enabled =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
      if (state.wordWrap === enabled) return;
      state.wordWrap = enabled;
      state.shapeKey = null;
      state.layoutKey = null;
      state.layout = null;
      schedulePaint(util.target, state);
    }

    setLetterSpacing(args, util) {
      const state = getState(util.target);
      const letterSpacing = Scratch.Cast.toNumber(args.SPACE);
      if (state.letterSpacing === letterSpacing) return;
      state.letterSpacing = letterSpacing;
      schedulePaint(util.target, state);
    }

    setLineHeight(args, util) {
      const state = getState(util.target);
      const lineHeight = Math.max(0, Scratch.Cast.toNumber(args.HEIGHT));
      if (state.lineSpacing === lineHeight) return;
      state.lineSpacing = lineHeight;
      schedulePaint(util.target, state);
    }

    setLineHeightUsesDefaultSize(args, util) {
      const state = getState(util.target);
      const enabled =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
      if (state.lineHeightUsesDefaultSize === enabled) return;
      state.lineHeightUsesDefaultSize = enabled;
      state.shapeKey = null;
      state.layoutKey = null;
      state.layout = null;
      schedulePaint(util.target, state);
    }

    setListingPadding(args, util) {
      const state = getState(util.target);
      const enabled =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
      if (state.listingPadding === enabled) return;
      state.listingPadding = enabled;
      state.shapeKey = null;
      state.layoutKey = null;
      state.layout = null;
      schedulePaint(util.target, state);
    }

    setTextShadowEnabled(args, util) {
      const state = getState(util.target);
      state.textShadow.enabled =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
      schedulePaint(util.target, state);
    }

    setTextShadowColor(args, util) {
      const state = getState(util.target);
      const color = Scratch.Cast.toString(args.COLOR);
      if (state.textShadow.color === color) return;
      state.textShadow.color = color;
      schedulePaint(util.target, state);
    }

    setTextShadowOpacity(args, util) {
      const state = getState(util.target);
      state.textShadow.opacity = clampPercent(Scratch.Cast.toNumber(args.PCT));
      schedulePaint(util.target, state);
    }

    setTextShadowBlur(args, util) {
      const state = getState(util.target);
      state.textShadow.blur = Math.max(0, Scratch.Cast.toNumber(args.BLUR));
      schedulePaint(util.target, state);
    }

    setTextShadowOffset(args, util) {
      const state = getState(util.target);
      state.textShadow.offsetX = Scratch.Cast.toNumber(args.X);
      state.textShadow.offsetY = Scratch.Cast.toNumber(args.Y);
      schedulePaint(util.target, state);
    }

    setTextBackgroundEnabled(args, util) {
      const state = getState(util.target);
      state.textBackground.enabled =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
      schedulePaint(util.target, state);
    }

    setTextBackgroundColor(args, util) {
      const state = getState(util.target);
      const color = Scratch.Cast.toString(args.COLOR);
      if (state.textBackground.color === color) return;
      state.textBackground.color = color;
      schedulePaint(util.target, state);
    }

    setTextBackgroundOpacity(args, util) {
      const state = getState(util.target);
      state.textBackground.opacity = clampPercent(
        Scratch.Cast.toNumber(args.PCT)
      );
      schedulePaint(util.target, state);
    }

    setTextBackgroundRadius(args, util) {
      const state = getState(util.target);
      state.textBackground.radius = Math.max(
        0,
        Scratch.Cast.toNumber(args.RADIUS)
      );
      schedulePaint(util.target, state);
    }

    setTextBackgroundPadding(args, util) {
      const state = getState(util.target);
      state.textBackground.padding = Math.max(
        0,
        Scratch.Cast.toNumber(args.PADDING)
      );
      schedulePaint(util.target, state);
    }

    setTextBorderEnabled(args, util) {
      const state = getState(util.target);
      state.textBorder.enabled =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
      schedulePaint(util.target, state);
    }

    setTextBorderColor(args, util) {
      const state = getState(util.target);
      const color = Scratch.Cast.toString(args.COLOR);
      if (state.textBorder.color === color) return;
      state.textBorder.color = color;
      schedulePaint(util.target, state);
    }

    setTextBorderOpacity(args, util) {
      const state = getState(util.target);
      state.textBorder.opacity = clampPercent(Scratch.Cast.toNumber(args.PCT));
      schedulePaint(util.target, state);
    }

    setTextBorderSize(args, util) {
      const state = getState(util.target);
      state.textBorder.size = Math.max(0, Scratch.Cast.toNumber(args.SIZE));
      schedulePaint(util.target, state);
    }

    setBackgroundBorder(args, util) {
      const state = getState(util.target);
      const color = Scratch.Cast.toString(args.COLOR);
      const size = Math.max(0, Scratch.Cast.toNumber(args.SIZE));
      state.textBackgroundBorder.color = color;
      state.textBackgroundBorder.size = size;
      schedulePaint(util.target, state);
    }

    setBackgroundBorderColor(args, util) {
      const state = getState(util.target);
      state.textBackgroundBorder.color = Scratch.Cast.toString(args.COLOR);
      schedulePaint(util.target, state);
    }

    setBackgroundBorderSize(args, util) {
      const state = getState(util.target);
      state.textBackgroundBorder.size = Math.max(
        0,
        Scratch.Cast.toNumber(args.SIZE)
      );
      schedulePaint(util.target, state);
    }

    setBackgroundBorderRoundness(args, util) {
      const state = getState(util.target);
      state.textBackgroundBorder.roundness = clampPercent(
        Scratch.Cast.toNumber(args.ROUNDNESS)
      );
      schedulePaint(util.target, state);
    }

    repeatForTag(args, util) {
      const frame = util.stackFrame;
      const rootFrame = util.thread.stackFrames[0];
      let loop = frame.irisTagLoop;

      if (!loop) {
        const tag = Scratch.Cast.toString(args.TAG).toLowerCase();
        loop = {
          indices: taggedCharacterIndices(util.target, tag),
          position: 0,
        };
        frame.irisTagLoop = loop;
        rootFrame.irisTagCharacterNumber = 0;
      }

      if (loop.position >= loop.indices.length) return;
      rootFrame.irisTagCharacterNumber = loop.indices[loop.position] + 1;
      loop.position++;
      util.startBranch(1, true);
    }

    repeatForTagData(args, util) {
      const frame = util.stackFrame;
      const rootFrame = util.thread.stackFrames[0];
      let loop = frame.irisTagDataLoop;

      if (!loop) {
        const tag = Scratch.Cast.toString(args.TAG).toLowerCase();
        loop = {
          entries: taggedCharacterEntries(util.target, tag),
          position: 0,
        };
        frame.irisTagDataLoop = loop;
        rootFrame.irisTagCharacterNumber = 0;
        rootFrame.irisTagData = "";
      }

      if (loop.position >= loop.entries.length) return;
      const entry = loop.entries[loop.position];
      rootFrame.irisTagCharacterNumber = entry.index + 1;
      rootFrame.irisTagData = entry.data;
      loop.position++;
      util.startBranch(1, true);
    }

    currentTagData(args, util) {
      const rootFrame = util.thread && util.thread.stackFrames[0];
      return rootFrame && rootFrame.irisTagData !== undefined
        ? rootFrame.irisTagData
        : "";
    }

    repeatForEachChar(args, util) {
      const frame = util.stackFrame;
      const rootFrame = util.thread.stackFrames[0];
      let loop = frame.irisEachCharLoop;

      if (!loop) {
        const state = getState(util.target);
        loop = {
          count: stripMarkup(state.rawText).length,
          position: 0,
        };
        frame.irisEachCharLoop = loop;
        rootFrame.irisTagCharacterNumber = 0;
      }

      if (loop.position >= loop.count) return;
      rootFrame.irisTagCharacterNumber = loop.position + 1;
      loop.position++;
      util.startBranch(1, true);
    }

    repeatForCharInLine(args, util) {
      const frame = util.stackFrame;
      const rootFrame = util.thread.stackFrames[0];
      let loop = frame.irisCharInLineLoop;

      if (!loop) {
        loop = {
          entries: charLineIndices(util.target),
          position: 0,
        };
        frame.irisCharInLineLoop = loop;
        rootFrame.irisTagCharacterNumber = 0;
        rootFrame.irisLineNumber = 0;
      }

      if (loop.position >= loop.entries.length) return;
      const entry = loop.entries[loop.position];
      rootFrame.irisTagCharacterNumber = entry.charIndex + 1;
      rootFrame.irisLineNumber = entry.line;
      loop.position++;
      util.startBranch(1, true);
    }

    currentLineIndex(args, util) {
      const rootFrame = util.thread && util.thread.stackFrames[0];
      return rootFrame && rootFrame.irisLineNumber !== undefined
        ? rootFrame.irisLineNumber
        : 0;
    }

    repeatForEachWord(args, util) {
      const frame = util.stackFrame;
      const rootFrame = util.thread.stackFrames[0];
      let loop = frame.irisEachWordLoop;

      if (!loop) {
        loop = {
          words: wordSpans(util.target),
          position: 0,
        };
        frame.irisEachWordLoop = loop;
        rootFrame.irisWordNumber = 0;
        rootFrame.irisWordValue = "";
        rootFrame.irisTagCharacterNumber = 0;
      }

      if (loop.position >= loop.words.length) return;
      const word = loop.words[loop.position];
      rootFrame.irisWordNumber = loop.position + 1;
      rootFrame.irisWordValue = word.text;
      rootFrame.irisTagCharacterNumber = word.charIndex;
      loop.position++;
      util.startBranch(1, true);
    }

    currentWordIndex(args, util) {
      const rootFrame = util.thread && util.thread.stackFrames[0];
      return rootFrame && rootFrame.irisWordNumber !== undefined
        ? rootFrame.irisWordNumber
        : 0;
    }

    currentWordValue(args, util) {
      const rootFrame = util.thread && util.thread.stackFrames[0];
      return rootFrame && rootFrame.irisWordValue !== undefined
        ? rootFrame.irisWordValue
        : "";
    }

    currentCharValue(args, util) {
      const cur =
        (util.thread && util.thread._irisChar) || util.target._irisTypingChar;
      return cur ? cur.char : "";
    }

    currentCharIndex(args, util) {
      const rootFrame = util.thread && util.thread.stackFrames[0];
      if (rootFrame && rootFrame.irisTagCharacterNumber !== undefined) {
        return rootFrame.irisTagCharacterNumber;
      }
      const cur =
        (util.thread && util.thread._irisChar) || util.target._irisTypingChar;
      return cur ? cur.index + 1 : 0;
    }

    repeatForTag_nitrobolt(args, util) {
      return this.repeatForTag(args, util);
    }

    repeatForTagData_nitrobolt(args, util) {
      return this.repeatForTagData(args, util);
    }

    repeatForEachChar_nitrobolt(args, util) {
      return this.repeatForEachChar(args, util);
    }

    repeatForCharInLine_nitrobolt(args, util) {
      return this.repeatForCharInLine(args, util);
    }

    repeatForEachWord_nitrobolt(args, util) {
      return this.repeatForEachWord(args, util);
    }

    currentCharIndex_nitrobolt(args, util) {
      return this.currentCharIndex(args, util);
    }

    currentTagData_nitrobolt(args, util) {
      return this.currentTagData(args, util);
    }

    currentLineIndex_nitrobolt(args, util) {
      return this.currentLineIndex(args, util);
    }

    currentWordIndex_nitrobolt(args, util) {
      return this.currentWordIndex(args, util);
    }

    currentWordValue_nitrobolt(args, util) {
      return this.currentWordValue(args, util);
    }

    setResetCharTransformsOnText(args, util) {
      const state = getState(util.target);
      state.resetCharTransformsOnText =
        Scratch.Cast.toString(args.ENABLED).toLowerCase() === "on";
    }

    setCharPos(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const x = Scratch.Cast.toNumber(args.X);
      const y = Scratch.Cast.toNumber(args.Y);
      const exists = !!state.charOverrides[idx];
      const o = getCharOverride(state, idx);
      if (exists && o.x === x && o.y === y) return;
      o.x = x;
      o.y = y;
      state.charTransformsVersion++;
      schedulePaint(util.target, state);
    }

    changeCharPos(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const x = Scratch.Cast.toNumber(args.X);
      const y = Scratch.Cast.toNumber(args.Y);
      const exists = !!state.charOverrides[idx];
      const o = getCharOverride(state, idx);
      if (exists && x === 0 && y === 0) return;
      o.x += x;
      o.y += y;
      state.charTransformsVersion++;
      schedulePaint(util.target, state);
    }

    setCharAxisPos(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const axis = Scratch.Cast.toString(args.AXIS) === "y" ? "y" : "x";
      const value = Scratch.Cast.toNumber(args.VALUE);
      const exists = !!state.charOverrides[idx];
      const o = getCharOverride(state, idx);
      if (exists && o[axis] === value) return;
      o[axis] = value;
      state.charTransformsVersion++;
      schedulePaint(util.target, state);
    }

    setCharRotation(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const rotation = Scratch.Cast.toNumber(args.DEG);
      const exists = !!state.charOverrides[idx];
      const o = getCharOverride(state, idx);
      if (exists && o.rotation === rotation) return;
      o.rotation = rotation;
      state.charTransformsVersion++;
      schedulePaint(util.target, state);
    }

    changeCharRotation(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const rotation = Scratch.Cast.toNumber(args.DEG);
      const exists = !!state.charOverrides[idx];
      const o = getCharOverride(state, idx);
      if (exists && rotation === 0) return;
      o.rotation += rotation;
      state.charTransformsVersion++;
      schedulePaint(util.target, state);
    }

    setCharOpacity(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const opacity = clampPercentToUnit(Scratch.Cast.toNumber(args.PCT));
      const exists = !!state.charOverrides[idx];
      const o = getCharOverride(state, idx);
      if (exists && o.opacity === opacity) return;
      o.opacity = opacity;
      state.charTransformsVersion++;
      schedulePaint(util.target, state);
    }

    setCharColor(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const color = Scratch.Cast.toString(args.COLOR);
      const exists = !!state.charOverrides[idx];
      const o = getCharOverride(state, idx);
      if (exists && o.color === color) return;
      o.color = color;
      state.charTransformsVersion++;
      schedulePaint(util.target, state);
    }

    clearCharColor(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const o = state.charOverrides[idx];
      if (!o || o.color === null) return;
      o.color = null;
      state.charTransformsVersion++;
      schedulePaint(util.target, state);
    }

    setCharEffect(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const name = normalizeEffectName(args.EFFECT);
      if (!name) return;
      const amount = Scratch.Cast.toNumber(args.VALUE);
      if (!Number.isFinite(amount)) return;
      const effects = state.charEffects || (state.charEffects = {});
      const current = effects[idx];
      if (current && _hasOwn.call(current, name) && current[name] === amount)
        return;
      const next = Object.assign({}, current);
      next[name] = amount;
      effects[idx] = next;
      state.charTransformsVersion++;
      schedulePaint(util.target, state);
    }

    setCharScale(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const scale = Math.max(0, Scratch.Cast.toNumber(args.PCT)) / 100;
      const exists = !!state.charOverrides[idx];
      const o = getCharOverride(state, idx);
      if (exists && o.scale === scale) return;
      o.scale = scale;
      state.charTransformsVersion++;
      schedulePaint(util.target, state);
    }

    animateChar(args, util) {
      const target = util.target;
      const state = getState(target);

      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const property = Scratch.Cast.toString(args.PROPERTY).toLowerCase();
      const validProps = ["x", "y", "rotation", "opacity", "scale"];
      if (!validProps.includes(property)) return;
      let targetValue = Scratch.Cast.toNumber(args.VALUE);
      if (property === "opacity") targetValue = clampPercentToUnit(targetValue);
      if (property === "scale") targetValue = Math.max(0, targetValue) / 100;
      const duration = Math.max(0, Scratch.Cast.toNumber(args.SECS));
      const easingName = Scratch.Cast.toString(args.EASING).toLowerCase();
      const easing = Object.prototype.hasOwnProperty.call(
        EasingMethods,
        easingName
      )
        ? easingName
        : "linear";
      const direction = Scratch.Cast.toString(args.DIRECTION).toLowerCase();
      const o = getCharOverride(state, idx);

      const key = target.id + "\u0001" + idx + "\u0001" + property;
      if (duration <= 0) {
        deleteCharAnimation(target.id, key);
        o[property] = targetValue;
        state.charTransformsVersion++;
        schedulePaint(target, state);
        startCharAnimationFinishedHat(target);
        return;
      }

      const token = charAnimTokenSeq++;
      addCharAnimation(target.id, key, {
        target,
        state,
        index: idx,
        property,
        easing,
        direction,
        from:
          o[property] == null
            ? property === "scale" || property === "opacity"
              ? 1
              : 0
            : o[property],
        to: targetValue,
        startTime: nowMs(),
        duration: duration * 1000,
        token,
      });
      ensureAnimationTicker();
    }

    animateCharNew(args, util) {
      const target = util.target;
      const state = getState(target);
      const frame = util.stackFrame;

      if (frame.irisAnimKey === undefined) {
        const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
        const property = Scratch.Cast.toString(args.PROPERTY).toLowerCase();
        const validProps = ["x", "y", "rotation", "opacity", "scale"];
        if (!validProps.includes(property)) {
          frame.irisAnimKey = null;
          return;
        }
        let targetValue = Scratch.Cast.toNumber(args.VALUE);
        if (property === "opacity")
          targetValue = clampPercentToUnit(targetValue);
        if (property === "scale") targetValue = Math.max(0, targetValue) / 100;
        const duration = Math.max(0, Scratch.Cast.toNumber(args.SECS));
        const easingName = Scratch.Cast.toString(args.EASING).toLowerCase();
        const easing = Object.prototype.hasOwnProperty.call(
          EasingMethods,
          easingName
        )
          ? easingName
          : "linear";
        const direction = Scratch.Cast.toString(args.DIRECTION).toLowerCase();
        const shouldWait =
          Scratch.Cast.toString(args.WAIT).toLowerCase() !== "don't wait";
        const o = getCharOverride(state, idx);

        const key = target.id + "\u0001" + idx + "\u0001" + property;
        if (duration <= 0) {
          deleteCharAnimation(target.id, key);
          o[property] = targetValue;
          state.charTransformsVersion++;
          schedulePaint(target, state);
          startCharAnimationFinishedHat(target);
          frame.irisAnimKey = null;
          return;
        }

        const token = charAnimTokenSeq++;
        addCharAnimation(target.id, key, {
          target,
          state,
          index: idx,
          property,
          easing,
          direction,
          from:
            o[property] == null
              ? property === "scale" || property === "opacity"
                ? 1
                : 0
              : o[property],
          to: targetValue,
          startTime: nowMs(),
          duration: duration * 1000,
          token,
        });
        ensureAnimationTicker();

        if (!shouldWait) {
          frame.irisAnimKey = null;
          return;
        }

        frame.irisAnimKey = key;
        frame.irisAnimToken = token;
      }

      if (frame.irisAnimKey === null) return;

      const current = charAnimations.get(frame.irisAnimKey);
      if (current && current.token === frame.irisAnimToken) {
        util.yieldTick();
        return;
      }
    }

    stopCharAnimations(args, util) {
      const target = util.target;
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      clearCharAnimationsForTargetIndex(target.id, idx);
    }

    resetCharTransform(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      this.stopCharAnimations(args, util);
      const hasEffects = !!state.charEffects && !!state.charEffects[idx];
      const styleOverride = state.charStyleOverrides[idx];
      const hasDimensions =
        !!styleOverride &&
        (styleOverride.dimensionOffsetX !== undefined ||
          styleOverride.dimensionOffsetY !== undefined);
      if (state.charOverrides[idx] || hasEffects || hasDimensions) {
        delete state.charOverrides[idx];
        if (hasEffects) delete state.charEffects[idx];
        if (hasDimensions) {
          delete styleOverride.dimensionOffsetX;
          delete styleOverride.dimensionOffsetY;
          if (!Object.keys(styleOverride).length)
            delete state.charStyleOverrides[idx];
          state.charStyleOverridesVersion++;
          state.shapeKey = null;
          state.layout = null;
          state.paintFingerprint = null;
        }
        state.charOverridesVersion++;
        state.charTransformsVersion++;
        schedulePaint(util.target, state);
      }
    }

    resetAllCharTransforms(args, util) {
      const state = getState(util.target);
      const target = util.target;
      clearCharAnimationsForTarget(target.id);
      const hasEffects =
        !!state.charEffects && Object.keys(state.charEffects).length > 0;
      const hasDimensionOverrides = Object.keys(
        state.charStyleOverrides || {}
      ).some((index) => {
        const override = state.charStyleOverrides[index];
        return (
          override &&
          (override.dimensionOffsetX !== undefined ||
            override.dimensionOffsetY !== undefined)
        );
      });
      if (
        Object.keys(state.charOverrides).length ||
        hasEffects ||
        hasDimensionOverrides
      ) {
        state.charOverrides = {};
        state.charEffects = {};
        for (const index in state.charStyleOverrides) {
          const override = state.charStyleOverrides[index];
          if (!override) continue;
          delete override.dimensionOffsetX;
          delete override.dimensionOffsetY;
          if (!Object.keys(override).length)
            delete state.charStyleOverrides[index];
        }
        state.charOverridesVersion++;
        state.charTransformsVersion++;
        state.charStyleOverridesVersion++;
        state.shapeKey = null;
        state.layout = null;
        state.paintFingerprint = null;
        schedulePaint(util.target, state);
      }
    }

    getCharacterStyle(args, util) {
      const state = getState(util.target);
      flushRenderIfDirty(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const box = state.charBoxes[idx];
      return box && box.style ? JSON.stringify(box.style) : "";
    }

    setCharacterStyle(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      flushRenderIfDirty(util.target);
      const box = state.charBoxes[idx];
      if (!box || !box.style) return;

      let input;
      try {
        input = JSON.parse(Scratch.Cast.toString(args.STYLE));
      } catch (e) {
        return;
      }
      const style = characterStyleFromJSON(input, box.style);
      if (!style) return;
      state.charStyleOverrides[idx] = style;
      state.charStyleOverridesVersion++;
      state.shapeKey = null;
      state.layout = null;
      state.paintFingerprint = null;
      schedulePaint(util.target, state);
    }

    resetCharacterStyle(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      if (!state.charStyleOverrides[idx]) return;
      delete state.charStyleOverrides[idx];
      state.charStyleOverridesVersion++;
      state.shapeKey = null;
      state.layout = null;
      state.paintFingerprint = null;
      schedulePaint(util.target, state);
    }

    setCharacterMask(args, util) {
      const state = getState(util.target);
      const { start, end } = indexRange(
        Scratch.Cast.toNumber(args.START),
        Scratch.Cast.toNumber(args.END)
      );
      const ref = Scratch.Cast.toString(args.COSTUME);
      const sepIndex = ref.indexOf(": ");
      if (sepIndex === -1) return;
      const targetName = ref.slice(0, sepIndex);
      const costumeName = ref.slice(sepIndex + 2);
      if (!targetName || !costumeName) return;

      getMaskTexture(targetName, costumeName);

      let paintNeeded = false;
      for (let idx = start; idx <= end; idx++) {
        const existing = state.charMasks[idx];
        if (
          existing &&
          existing.targetName === targetName &&
          existing.costumeName === costumeName
        ) {
          paintNeeded = true;
          continue;
        }
        setCharMaskForIndex(state, idx, {
          targetName,
          costumeName,
          coverage: existing ? existing.coverage : 100,
          opacity: existing ? existing.opacity : 100,
          blur: existing ? existing.blur : 2,
          x: existing ? existing.x : 0,
          y: existing ? existing.y : 0,
          zoom: existing ? existing.zoom : 100,
          rotation: existing ? existing.rotation : 0,
          direction: existing ? existing.direction : wipeDirectionBottomUp,
          seamless: existing ? existing.seamless : true,
        });
        paintNeeded = true;
      }
      if (paintNeeded) schedulePaint(util.target, state);
    }

    setCharacterMaskCoverage(args, util) {
      const state = getState(util.target);
      const { start, end } = indexRange(
        Scratch.Cast.toNumber(args.START),
        Scratch.Cast.toNumber(args.END)
      );
      const coverage = Scratch.Cast.toNumber(args.COVERAGE);
      let changed = false;
      for (let idx = start; idx <= end; idx++) {
        const existing = state.charMasks[idx];
        if (!existing) continue;
        if (existing.coverage === coverage) continue;
        existing.coverage = coverage;
        changed = true;
      }
      if (changed) {
        state.charMasksVersion++;
        schedulePaint(util.target, state);
      }
    }

    setCharacterMaskOpacity(args, util) {
      const state = getState(util.target);
      const { start, end } = indexRange(
        Scratch.Cast.toNumber(args.START),
        Scratch.Cast.toNumber(args.END)
      );
      const opacity = Scratch.Cast.toNumber(args.OPACITY);
      let changed = false;
      for (let idx = start; idx <= end; idx++) {
        const existing = state.charMasks[idx];
        if (!existing) continue;
        if (existing.opacity === opacity) continue;
        existing.opacity = opacity;
        changed = true;
      }
      if (changed) {
        state.charMasksVersion++;
        schedulePaint(util.target, state);
      }
    }

    setCharacterMaskBlur(args, util) {
      const state = getState(util.target);
      const { start, end } = indexRange(
        Scratch.Cast.toNumber(args.START),
        Scratch.Cast.toNumber(args.END)
      );
      const blur = Scratch.Cast.toNumber(args.BLUR);
      let changed = false;
      for (let idx = start; idx <= end; idx++) {
        const existing = state.charMasks[idx];
        if (!existing) continue;
        if (existing.blur === blur) continue;
        existing.blur = blur;
        changed = true;
      }
      if (changed) {
        state.charMasksVersion++;
        schedulePaint(util.target, state);
      }
    }

    setCharacterMaskPosition(args, util) {
      const state = getState(util.target);
      const { start, end } = indexRange(
        Scratch.Cast.toNumber(args.START),
        Scratch.Cast.toNumber(args.END)
      );
      const x = Scratch.Cast.toNumber(args.X);
      const y = Scratch.Cast.toNumber(args.Y);
      let changed = false;
      let geometryChanged = false;
      for (let idx = start; idx <= end; idx++) {
        const existing = state.charMasks[idx];
        if (!existing) continue;
        if (existing.x === x && existing.y === y) continue;
        geometryChanged = true;
        existing.x = x;
        existing.y = y;
        changed = true;
      }
      if (changed) {
        state.charMasksVersion++;
        if (geometryChanged) state.charMaskGeometryVersion++;
        schedulePaint(util.target, state);
      }
    }

    changeCharacterMaskPosition(args, util) {
      const state = getState(util.target);
      const { start, end } = indexRange(
        Scratch.Cast.toNumber(args.START),
        Scratch.Cast.toNumber(args.END)
      );
      const dx = Scratch.Cast.toNumber(args.X);
      const dy = Scratch.Cast.toNumber(args.Y);
      let changed = false;
      if (dx !== 0 || dy !== 0) {
        for (let idx = start; idx <= end; idx++) {
          const existing = state.charMasks[idx];
          if (!existing) continue;
          existing.x = (existing.x || 0) + dx;
          existing.y = (existing.y || 0) + dy;
          changed = true;
        }
      }
      if (changed) {
        state.charMasksVersion++;
        schedulePaint(util.target, state);
      }
    }

    setCharacterMaskZoom(args, util) {
      const state = getState(util.target);
      const { start, end } = indexRange(
        Scratch.Cast.toNumber(args.START),
        Scratch.Cast.toNumber(args.END)
      );
      const zoom = Scratch.Cast.toNumber(args.ZOOM);
      let changed = false;
      for (let idx = start; idx <= end; idx++) {
        const existing = state.charMasks[idx];
        if (!existing) continue;
        if (existing.zoom === zoom) continue;
        existing.zoom = zoom;
        changed = true;
      }
      if (changed) {
        state.charMasksVersion++;
        schedulePaint(util.target, state);
      }
    }

    setCharacterMaskRotation(args, util) {
      const state = getState(util.target);
      const { start, end } = indexRange(
        Scratch.Cast.toNumber(args.START),
        Scratch.Cast.toNumber(args.END)
      );
      const rotation = Scratch.Cast.toNumber(args.ROTATION);
      let changed = false;
      for (let idx = start; idx <= end; idx++) {
        const existing = state.charMasks[idx];
        if (!existing) continue;
        if (existing.rotation === rotation) continue;
        existing.rotation = rotation;
        changed = true;
      }
      if (changed) {
        state.charMasksVersion++;
        schedulePaint(util.target, state);
      }
    }

    setCharacterMaskDirection(args, util) {
      const state = getState(util.target);
      const { start, end } = indexRange(
        Scratch.Cast.toNumber(args.START),
        Scratch.Cast.toNumber(args.END)
      );
      const direction =
        Scratch.Cast.toString(args.DIRECTION) || wipeDirectionBottomUp;
      let changed = false;
      for (let idx = start; idx <= end; idx++) {
        const existing = state.charMasks[idx];
        if (!existing) continue;
        if (existing.direction === direction) continue;
        existing.direction = direction;
        changed = true;
      }
      if (changed) {
        state.charMasksVersion++;
        state.charMaskGeometryVersion++;
        schedulePaint(util.target, state);
      }
    }

    setCharacterMaskSeamless(args, util) {
      const state = getState(util.target);
      const { start, end } = indexRange(
        Scratch.Cast.toNumber(args.START),
        Scratch.Cast.toNumber(args.END)
      );
      const seamless =
        Scratch.Cast.toString(args.SEAMLESS).toLowerCase() === "on";
      let changed = false;
      for (let idx = start; idx <= end; idx++) {
        const existing = state.charMasks[idx];
        if (!existing || existing.seamless === seamless) continue;
        existing.seamless = seamless;
        changed = true;
      }
      if (changed) {
        state.charMasksVersion++;
        state.charMaskGeometryVersion++;
        schedulePaint(util.target, state);
      }
    }

    setCharacterMaskTiling(args, util) {
      const state = getState(util.target);
      const tiling = Scratch.Cast.toString(args.TILING).trim().toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(maskTilingModes, tiling))
        return;
      if (state.maskTiling === tiling) return;
      state.maskTiling = tiling;
      state.charMasksVersion++;
      schedulePaint(util.target, state);
    }

    clearCharacterMask(args, util) {
      const state = getState(util.target);
      const { start, end } = indexRange(
        Scratch.Cast.toNumber(args.START),
        Scratch.Cast.toNumber(args.END)
      );
      let changed = false;
      for (let idx = start; idx <= end; idx++) {
        if (clearCharMaskForIndex(state, idx)) changed = true;
      }
      if (changed) schedulePaint(util.target, state);
    }

    clearAllCharacterMasks(args, util) {
      const state = getState(util.target);
      if (!Object.keys(state.charMasks).length) return;
      state.charMasks = {};
      state.charMasksVersion++;
      state.charMaskGeometryVersion++;
      schedulePaint(util.target, state);
    }

    characterHasMask(args, util) {
      const state = getState(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      return !!state.charMasks[idx];
    }

    getCharX(args, util) {
      const state = getState(util.target);
      flushRenderIfDirty(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const box = state.charBoxes[idx];
      return box ? box.x : 0;
    }

    getCharY(args, util) {
      const state = getState(util.target);
      flushRenderIfDirty(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const box = state.charBoxes[idx];
      return box ? box.y : 0;
    }

    getCharAt(args, util) {
      const state = getState(util.target);
      const plain = stripMarkup(state.rawText);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      return plain[idx] || "";
    }

    getCharDimension(args, util) {
      const state = getState(util.target);
      flushRenderIfDirty(util.target);
      const idx = Scratch.Cast.toNumber(args.INDEX) - 1;
      const box = state.charBoxes[idx];
      if (!box) return 0;
      const dimension = Scratch.Cast.toString(args.DIMENSION).toLowerCase();
      return dimension === "height" ? box.height : box.width;
    }

    setCharacterDimensions(args, util) {
      this.changeCharacterDimensions(
        { INDEX: args.INDEX, X: args.X, Y: args.Y, MODE: "set" },
        util
      );
    }

    changeCharacterDimensions(args, util) {
      const state = getState(util.target);
      const idx = Math.floor(Scratch.Cast.toNumber(args.INDEX)) - 1;
      if (idx < 0) return;
      const x = Scratch.Cast.toNumber(args.X);
      const y = Scratch.Cast.toNumber(args.Y);
      const old = state.charStyleOverrides[idx] || {};
      const next = Object.assign({}, old);
      next.dimensionOffsetX =
        args.MODE === "set" ? x : (next.dimensionOffsetX || 0) + x;
      next.dimensionOffsetY =
        args.MODE === "set" ? y : (next.dimensionOffsetY || 0) + y;
      state.charStyleOverrides[idx] = next;
      state.charStyleOverridesVersion++;
      state.shapeKey = null;
      state.layout = null;
      state.paintFingerprint = null;
      schedulePaint(util.target, state);
    }

    getCharCount(args, util) {
      const state = getState(util.target);
      return stripMarkup(state.rawText).length;
    }

    getPlainText(args, util) {
      const state = getState(util.target);
      return stripMarkup(state.rawText);
    }

    getFinalText(args, util) {
      const state = getState(util.target);
      return state.finalText;
    }

    getTotalText(args, util) {
      const state = getState(util.target);
      return state.totalRawText;
    }

    getExactTextWidth(args, util) {
      const target =
        util && util.target
          ? util.target
          : runtime.getEditingTarget();
      if (!target) return 0;
      flushRenderIfDirty(target);
      return getExactTextDimensionsForTarget(target).width;
    }

    getExactTextHeight(args, util) {
      const target =
        util && util.target
          ? util.target
          : runtime.getEditingTarget();
      if (!target) return 0;
      flushRenderIfDirty(target);
      return getExactTextDimensionsForTarget(target).height;
    }

    colorMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const color = Scratch.Cast.toString(args.COLOR);
      return `[color=${color}]${text}[/color]`;
    }

    gradientMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const colors = Scratch.Cast.toString(args.COLORS)
        .split(",")
        .map((c) => c.trim())
        .filter((c) => c.length > 0);
      if (colors.length < 2) return text;
      const angle = Scratch.Cast.toNumber(args.ANGLE);
      const type = normalizeGradientType(args.TYPE);
      return `[gradient=${colors.join(",")}|${angle}|${type}]${text}[/gradient]`;
    }

    shadowMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const color = Scratch.Cast.toString(args.COLOR);
      const opacity = clampPercent(Scratch.Cast.toNumber(args.OPACITY));
      const blur = Math.max(0, Scratch.Cast.toNumber(args.BLUR));
      const offsetX = Scratch.Cast.toNumber(args.OFFSET_X);
      const offsetY = Scratch.Cast.toNumber(args.OFFSET_Y);
      return `[shadow=${color}|${opacity}|${blur}|${offsetX}|${offsetY}]${text}[/shadow]`;
    }

    borderMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const color = Scratch.Cast.toString(args.COLOR);
      const opacity = clampPercent(Scratch.Cast.toNumber(args.OPACITY));
      const size = Math.max(0, Scratch.Cast.toNumber(args.SIZE));
      return `[border=${color}|${opacity}|${size}]${text}[/border]`;
    }

    dimensionsMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const width = Scratch.Cast.toNumber(args.X);
      const height = Scratch.Cast.toNumber(args.Y);
      return `[dimensions=${width};${height}]${text}[/dimensions]`;
    }

    arrangeMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const code = Scratch.Cast.toString(args.CODE);
      return `[arrange=${code}]${text}[/arrange]`;
    }

    arrangementCodePreset(args) {
      const shape = Scratch.Cast.toString(args.SHAPE).toLowerCase();
      const size = Scratch.Cast.toNumber(args.SIZE);
      const angle = "i*2*pi/max(n,1)";
      const cosAngle = `cos(${angle})`;
      const sinAngle = `sin(${angle})`;
      if (shape === "square") {
        return `squareX(${size},i,n)|squareY(${size},i,n)`;
      }
      if (shape === "line") {
        return `${size}*(2*i-max(n-1,0))/max(n-1,1)|0`;
      }
      if (shape === "wave") {
        return `${size}*(2*i-max(n-1,0))/max(n-1,1)|sin(i*2*pi/max(n-1,1))*${size}`;
      }
      if (shape === "spiral") {
        const spiralAngle = "i*2*pi/max(n-1,1)";
        return `${size}*i/max(n-1,1)*cos(${spiralAngle})|${size}*i/max(n-1,1)*sin(${spiralAngle})`;
      }
      return `${size}*${cosAngle}|${size}*${sinAngle}`;
    }

    styleMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const map = {
        bold: "b",
        italic: "i",
        underline: "u",
        strikethrough: "s",
      };
      const tag = map[args.STYLE] || "b";
      return `[${tag}]${text}[/${tag}]`;
    }

    sizeMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const size = Scratch.Cast.toNumber(args.SIZE);
      return `[size=${size}]${text}[/size]`;
    }

    blurMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const intensity = Math.min(
        100,
        Math.max(0, Scratch.Cast.toNumber(args.INTENSITY))
      );
      return `[blur=${intensity}]${text}[/blur]`;
    }

    effectMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const name = normalizeEffectName(args.EFFECT);
      const amount = Scratch.Cast.toNumber(args.VALUE);
      if (!name || !Number.isFinite(amount) || amount === 0) return text;
      return `[effect=${name}|${amount}]${text}[/effect]`;
    }

    layerMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const layer = parseLayerValue(Scratch.Cast.toNumber(args.LAYER), 0);
      return `[layer=${layer}]${text}[/layer]`;
    }

    perspectiveMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const x = Scratch.Cast.toNumber(args.X);
      const y = Scratch.Cast.toNumber(args.Y);
      const rotation = Scratch.Cast.toNumber(args.ROTATION);
      const scale = Scratch.Cast.toNumber(args.SCALE);
      return `[perspective=${x}|${y}|${rotation}|${scale}]${text}[/perspective]`;
    }

    fontMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const requested = Scratch.Cast.toString(args.FONT);
      const font =
        requested === randomId ? randomFontOtherThan(randomId) : requested;
      return `[font=${font}]${text}[/font]`;
    }

    tagMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const tag = Scratch.Cast.toString(args.TAG)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "");
      if (!tag) return text;
      return `[${tag}]${text}[/${tag}]`;
    }

    tagDataMarkup(args) {
      const text = Scratch.Cast.toString(args.TEXT);
      const tag = Scratch.Cast.toString(args.TAG)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "");
      if (!tag) return text;
      const data = Scratch.Cast.toString(args.DATA);
      if (!data) return `[${tag}]${text}[/${tag}]`;
      return `[${tag}=${data}]${text}[/${tag}]`;
    }

    waitMarkup(args) {
      const seconds = Math.max(0, Scratch.Cast.toNumber(args.SECONDS));
      return `[wait=${seconds}]`;
    }

    minLineFontSizeMarkup(args) {
      const size = Math.max(0, Scratch.Cast.toNumber(args.SIZE));
      return `[minlinefontsize=${size}]`;
    }
  }

  Scratch.extensions.register(new IrisText());
})(Scratch);
