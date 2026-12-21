// Name: LaTeX (KaTeX)
// ID: umikatexrenderer
// Description: Render mathematical formulas using KaTeX and export them as PNG or SVG images.
// By: umi-win
// License: MIT

(function (Scratch) {
  'use strict';

  const VER = '0.16.11';
  const CDN_SOURCES = [
    {
      name: 'jsDelivr',
      base: `https://cdn.jsdelivr.net/npm/katex@${VER}/dist/`,
      js: `https://cdn.jsdelivr.net/npm/katex@${VER}/dist/katex.min.js`,
      css: `https://cdn.jsdelivr.net/npm/katex@${VER}/dist/katex.min.css`
    },
    {
      name: 'unpkg',
      base: `https://unpkg.com/katex@${VER}/dist/`,
      js: `https://unpkg.com/katex@${VER}/dist/katex.min.js`,
      css: `https://unpkg.com/katex@${VER}/dist/katex.min.css`
    },
    {
      name: 'cdnjs',
      base: `https://cdnjs.cloudflare.com/ajax/libs/KaTeX/${VER}/`,
      js: `https://cdnjs.cloudflare.com/ajax/libs/KaTeX/${VER}/katex.min.js`,
      css: `https://cdnjs.cloudflare.com/ajax/libs/KaTeX/${VER}/katex.min.css`
    }
  ];

  let katexReady = false;
  let errorDetail = '';
  let loadPromise = null;
  let cachedInlineCss = '';
  let activeCssUrl = CDN_SOURCES[0].css;

  function normalizeLatex(raw) {
    return String(raw ?? '');
  }

  function escapeStyleText(css) {
    return String(css).replace(/<\/style>/gi, '<\\/style>');
  }

  function toBase64Utf8(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  async function blobToDataUrl(blob) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  }

  async function buildInlinedCss(cssUrl, baseUrl) {
    try {
      const res = await fetch(cssUrl);
      if (!res.ok) return '';
      let cssText = await res.text();

      const fontRegex = /url\((['"]?)(fonts\/[^)'"?]+\.woff2)(?:\?[^)'"]*)?\1\)/g;
      const paths = [...new Set([...cssText.matchAll(fontRegex)].map((m) => m[2]))];
      const fontMap = new Map();

      await Promise.all(
        paths.map(async (relPath) => {
          try {
            const fRes = await fetch(baseUrl + relPath);
            if (!fRes.ok) return;
            const url = await blobToDataUrl(await fRes.blob());
            if (url) fontMap.set(relPath, url);
          } catch (_) {
            // Ignore single font failure
          }
        })
      );

      cssText = cssText.replace(fontRegex, (_full, _q, relPath) => {
        const inlined = fontMap.get(relPath);
        return inlined ? `url("${inlined}")` : `url("${baseUrl + relPath}")`;
      });

      cssText = cssText.replace(
        /,\s*url\((['"]?)fonts\/[^)'"]+\.(woff|ttf)(?:\?[^)'"]*)?\1\)\s*format\((['"]?)(woff|truetype)\3\)/g,
        ''
      );

      return cssText;
    } catch (_) {
      return '';
    }
  }

  function ensureKatexLoaded(forceRetry = false) {
    if (window.katex && !forceRetry) {
      katexReady = true;
      errorDetail = '';
      return Promise.resolve();
    }
    if (loadPromise && !forceRetry) {
      return loadPromise;
    }

    errorDetail = '';
    loadPromise = new Promise((resolve) => {
      const trySource = (idx) => {
        if (idx >= CDN_SOURCES.length) {
          katexReady = false;
          errorDetail = 'Failed to load KaTeX from all CDNs.';
          resolve();
          return;
        }

        const src = CDN_SOURCES[idx];
        activeCssUrl = src.css;

        let link = document.getElementById('pm-katex-css');
        if (!link) {
          link = document.createElement('link');
          link.id = 'pm-katex-css';
          link.rel = 'stylesheet';
          document.head.appendChild(link);
        }
        link.href = src.css;

        const oldScript = document.getElementById('pm-katex-js');
        if (oldScript) oldScript.remove();

        const script = document.createElement('script');
        script.id = 'pm-katex-js';
        script.src = src.js;
        script.async = true;

        script.onload = async () => {
          if (!window.katex) {
            script.remove();
            trySource(idx + 1);
            return;
          }
          cachedInlineCss = await buildInlinedCss(src.css, src.base);
          katexReady = true;
          errorDetail = '';
          resolve();
        };

        script.onerror = () => {
          script.remove();
          trySource(idx + 1);
        };

        document.head.appendChild(script);
      };

      trySource(0);
    });

    return loadPromise;
  }

  if (Scratch.extensions.unsandboxed) {
    ensureKatexLoaded();
  } else {
    errorDetail = 'Unsandboxed mode is required to load KaTeX.';
  }

  function createKatexElement(latex, displayMode = true, color = '#000000', scale = 1) {
    const safeScale = Math.min(8, Math.max(0.25, Number(scale) || 1));
    const container = document.createElement('div');
    container.style.display = 'inline-block';
    container.style.padding = '4px 8px';
    container.style.color = color || '#000000';
    container.style.fontSize = `${16 * safeScale}px`;
    container.style.lineHeight = 'normal';

    const render = () => {
      if (!Scratch.extensions.unsandboxed) {
        container.textContent = 'Unsandboxed mode required.';
        container.style.color = '#ff4d4f';
        container.style.fontSize = '12px';
        return;
      }
      if (errorDetail || !window.katex) {
        container.textContent = errorDetail || 'KaTeX unavailable';
        container.style.color = '#ff4d4f';
        container.style.fontSize = '12px';
        return;
      }
      try {
        window.katex.render(normalizeLatex(latex), container, {
          displayMode,
          throwOnError: true,
          trust: false,
          output: 'html'
        });
      } catch (err) {
        container.textContent = `LaTeX Error: ${err.message}`;
        container.style.color = '#ff4d4f';
        container.style.fontSize = '12px';
      }
    };

    if (katexReady || errorDetail || !Scratch.extensions.unsandboxed) {
      render();
    } else {
      container.textContent = 'Loading KaTeX...';
      ensureKatexLoaded().then(render);
    }

    return container;
  }

  class KatexContent {
    constructor(latex, displayMode = true, color = '#000000', scale = 1) {
      this.latex = String(latex ?? '');
      this.displayMode = Boolean(displayMode);
      this.color = color || '#000000';
      this.scale = Math.min(8, Math.max(0.25, Number(scale) || 1));
    }

    toReporterContent() {
      return createKatexElement(this.latex, this.displayMode, this.color, this.scale);
    }

    toMonitorContent() {
      return createKatexElement(this.latex, this.displayMode, this.color, this.scale);
    }

    toString() {
      return normalizeLatex(this.latex);
    }
  }

  class KatexExtension {
    getInfo() {
      return {
        id: 'umikatexrenderer',
        name: 'LaTeX (KaTeX)',
        color1: '#00A86B',
        color2: '#008554',
        blocks: [
          {
            opcode: 'renderFormula',
            blockType: Scratch.BlockType.REPORTER,
            text: 'render [MODE] [LATEX] with color [COLOR] scale [SCALE]',
            arguments: {
              MODE: {
                type: Scratch.ArgumentType.STRING,
                menu: 'modeMenu',
                defaultValue: 'block'
              },
              LATEX: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: ' '
              },
              COLOR: {
                type: Scratch.ArgumentType.COLOR,
                defaultValue: '#000000'
              },
              SCALE: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 1.5
              }
            }
          },
          {
            opcode: 'exportAsDataURL',
            blockType: Scratch.BlockType.REPORTER,
            text: 'export [MODE] [LATEX] as [FORMAT] with color [COLOR] scale [DPI]',
            arguments: {
              MODE: {
                type: Scratch.ArgumentType.STRING,
                menu: 'modeMenu',
                defaultValue: 'block'
              },
              LATEX: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: ' '
              },
              FORMAT: {
                type: Scratch.ArgumentType.STRING,
                menu: 'formatMenu',
                defaultValue: 'png'
              },
              COLOR: {
                type: Scratch.ArgumentType.COLOR,
                defaultValue: '#000000'
              },
              DPI: {
                type: Scratch.ArgumentType.NUMBER,
                defaultValue: 3
              }
            }
          },
          {
            opcode: 'isReady',
            blockType: Scratch.BlockType.BOOLEAN,
            text: 'is KaTeX ready?'
          },
          {
            opcode: 'reloadKatex',
            blockType: Scratch.BlockType.COMMAND,
            text: 'Reload KaTeX'
          }
        ],
        menus: {
          modeMenu: {
            acceptReporters: true,
            items: [
              { text: 'Block', value: 'block' },
              { text: 'Inline', value: 'inline' }
            ]
          },
          formatMenu: {
            acceptReporters: true,
            items: [
              { text: 'PNG (Data URL)', value: 'png' },
              { text: 'SVG (Data URL)', value: 'svg' }
            ]
          }
        }
      };
    }

    renderFormula(args) {
      const displayMode = String(args.MODE).toLowerCase() !== 'inline';
      return new KatexContent(args.LATEX, displayMode, args.COLOR, args.SCALE);
    }

    async reloadKatex() {
      if (!Scratch.extensions.unsandboxed) return;
      await ensureKatexLoaded(true);
    }

    async exportAsDataURL(args) {
      if (!Scratch.extensions.unsandboxed) return '';
      await ensureKatexLoaded();
      if (errorDetail || !window.katex) return '';

      const displayMode = String(args.MODE).toLowerCase() !== 'inline';
      const scale = Math.min(6, Math.max(1, Number(args.DPI) || 3));
      const wrapper = document.createElement('div');
      wrapper.id = 'katex-export-root';
      wrapper.style.cssText = [
        'position:fixed',
        'left:-99999px',
        'top:-99999px',
        'display:inline-block',
        'padding:8px 12px',
        `color:${args.COLOR || '#000000'}`,
        'font-size:24px',
        'line-height:normal'
      ].join(';');

      try {
        window.katex.render(normalizeLatex(args.LATEX), wrapper, {
          displayMode,
          throwOnError: true,
          trust: false,
          output: 'html'
        });

        document.body.appendChild(wrapper);
        const rect = wrapper.getBoundingClientRect();
        const width = Math.max(1, Math.ceil(rect.width) || 100);
        const height = Math.max(1, Math.ceil(rect.height) || 50);
        const htmlContent = wrapper.outerHTML;
        wrapper.remove();

        const styleBlock = cachedInlineCss
          ? `<style>${escapeStyleText(cachedInlineCss)}</style>`
          : `<link rel="stylesheet" href="${activeCssUrl}" />`;

        const svgString = [
          `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
          `<foreignObject width="100%" height="100%">`,
          `<div xmlns="http://www.w3.org/1999/xhtml">`,
          styleBlock,
          `<style>#katex-export-root{position:static!important;left:auto!important;top:auto!important;margin:0!important}.katex-display{margin:0!important}</style>`,
          htmlContent,
          `</div>`,
          `</foreignObject>`,
          `</svg>`
        ].join('');

        const svgDataUrl = 'data:image/svg+xml;base64,' + toBase64Utf8(svgString);
        if (String(args.FORMAT).toLowerCase() === 'svg') {
          return svgDataUrl;
        }

        return await new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(width * scale);
            canvas.height = Math.round(height * scale);
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(svgDataUrl);
              return;
            }
            ctx.scale(scale, scale);
            ctx.drawImage(img, 0, 0);
            try {
              resolve(canvas.toDataURL('image/png'));
            } catch (_) {
              resolve(svgDataUrl);
            }
          };
          img.onerror = () => resolve(svgDataUrl);
          img.src = svgDataUrl;
        });
      } catch (_) {
        wrapper.remove();
        return '';
      }
    }

    isReady() {
      return katexReady;
    }
  }

  Scratch.extensions.register(new KatexExtension());
})(Scratch);
