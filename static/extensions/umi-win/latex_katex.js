// Name: LaTeX Renderer (Offline SVG)
// ID: katexRenderer
// Description: Render mathematical formulas offline into native SVG or PNG Data URLs without external CDNs.
// License: MPL-2.0

(function (Scratch) {
  'use strict';

  const GREEK_MAP = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε',
    zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
    lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ',
    rho: 'ρ', varrho: 'ρ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ',
    phi: 'φ', varphi: 'ϕ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
    Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω'
  };

  const SYMBOL_MAP = {
    infty: '∞', pm: '±', mp: '∓', times: '×', div: '÷', cdot: '·',
    leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠',
    approx: '≈', equiv: '≡', sim: '∼', cong: '≅', prop: '∝',
    rightarrow: '→', to: '→', leftarrow: '←', gets: '←',
    leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔',
    in: '∈', notin: '∉', subset: '⊂', supset: '⊃', cup: '∪', cap: '∩',
    emptyset: '∅', forall: '∀', exists: '∃', nabla: '∇', partial: '∂',
    cdotp: '·', ldots: '…', dots: '…', quad: ' ', qquad: '  '
  };

  const BIG_OPS = {
    sum: '∑',
    prod: '∏',
    int: '∫',
    oint: '∮',
    bigcup: '⋃',
    bigcap: '⋂'
  };

  function escapeXml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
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

  function estimateTextWidth(text, fontSize, italic = false) {
    const s = String(text ?? '');
    let w = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === ' ') {
        w += fontSize * 0.35;
      } else if ('iIl1|.,:;!'.includes(ch)) {
        w += fontSize * 0.32;
      } else if ('mwMW@%'.includes(ch)) {
        w += fontSize * 0.85;
      } else if (ch.charCodeAt(0) > 127) {
        w += fontSize * 0.72;
      } else {
        w += fontSize * 0.56;
      }
    }
    return Math.max(fontSize * 0.25, w * (italic ? 1.03 : 1));
  }

  // --- Tokenizer & Parser ---
  function tokenize(input) {
    const src = String(input ?? '').trim();
    const tokens = [];
    let i = 0;

    while (i < src.length) {
      const ch = src[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }
      if (ch === '{' || ch === '}' || ch === '^' || ch === '_' || ch === '&') {
        tokens.push({ type: ch, value: ch });
        i++;
        continue;
      }
      if (ch === '\\') {
        if (src[i + 1] === '\\') {
          tokens.push({ type: 'newline', value: '\\\\' });
          i += 2;
          continue;
        }
        const match = src.slice(i + 1).match(/^[a-zA-Z]+/);
        if (match) {
          tokens.push({ type: 'cmd', value: match[0] });
          i += 1 + match[0].length;
          continue;
        }
        if (i + 1 < src.length) {
          tokens.push({ type: 'sym', value: src[i + 1] });
          i += 2;
          continue;
        }
      }
      tokens.push({ type: 'text', value: ch });
      i++;
    }
    return tokens;
  }

  function parseFormula(input) {
    const tokens = tokenize(input);
    let pos = 0;

    function parseGroup(stopAtBrace = false, stopAtAmp = false, stopAtNewline = false) {
      const nodes = [];
      while (pos < tokens.length) {
        const tok = tokens[pos];
        if (stopAtBrace && tok.type === '}') {
          pos++;
          break;
        }
        if (stopAtAmp && (tok.type === '&' || tok.type === 'newline' || tok.type === '}')) {
          break;
        }
        if (stopAtNewline && (tok.type === 'newline' || tok.type === '}')) {
          break;
        }
        if (tok.type === '}') {
          pos++;
          continue;
        }
        if (tok.type === '{') {
          pos++;
          nodes.push({ type: 'group', children: parseGroup(true, false, false) });
          continue;
        }
        if (tok.type === 'cmd') {
          pos++;
          const cmd = tok.value;

          if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
            const num = parseAtom();
            const den = parseAtom();
            nodes.push({ type: 'frac', num, den });
            continue;
          }
          if (cmd === 'sqrt') {
            let index = null;
            if (tokens[pos] && tokens[pos].type === 'text' && tokens[pos].value === '[') {
              // Optional nth root [n]{x}
              pos++;
              const idxTokens = [];
              while (pos < tokens.length && !(tokens[pos].type === 'text' && tokens[pos].value === ']')) {
                idxTokens.push(tokens[pos]);
                pos++;
              }
              if (tokens[pos] && tokens[pos].type === 'text' && tokens[pos].value === ']') pos++;
              index = idxTokens.map((t) => t.value).join('');
            }
            const body = parseAtom();
            nodes.push({ type: 'sqrt', index, body });
            continue;
          }
          if (cmd === 'text' || cmd === 'mathrm' || cmd === 'operatorname') {
            const inner = parseAtom();
            nodes.push({ type: 'roman', body: inner });
            continue;
          }
          if (cmd === 'mathbf' || cmd === 'textbf') {
            const inner = parseAtom();
            nodes.push({ type: 'bold', body: inner });
            continue;
          }
          if (cmd === 'left') {
            const delim = tokens[pos] ? tokens[pos].value : '(';
            if (tokens[pos]) pos++;
            const inner = [];
            while (pos < tokens.length && !(tokens[pos].type === 'cmd' && tokens[pos].value === 'right')) {
              inner.push(parseAtom());
            }
            let rDelim = ')';
            if (tokens[pos] && tokens[pos].type === 'cmd' && tokens[pos].value === 'right') {
              pos++;
              rDelim = tokens[pos] ? tokens[pos].value : ')';
              if (tokens[pos]) pos++;
            }
            nodes.push({ type: 'delim', left: delim, right: rDelim, children: inner });
            continue;
          }
          if (cmd === 'begin') {
            const envName = readBraceText();
            const rows = parseMatrixRows(envName);
            nodes.push({ type: 'matrix', env: envName, rows });
            continue;
          }
          if (Object.prototype.hasOwnProperty.call(BIG_OPS, cmd)) {
            nodes.push({ type: 'bigop', symbol: BIG_OPS[cmd], sub: null, sup: null });
            continue;
          }
          if (Object.prototype.hasOwnProperty.call(GREEK_MAP, cmd)) {
            nodes.push({ type: 'sym', value: GREEK_MAP[cmd], italic: /^[a-z]/.test(cmd) });
            continue;
          }
          if (Object.prototype.hasOwnProperty.call(SYMBOL_MAP, cmd)) {
            nodes.push({ type: 'sym', value: SYMBOL_MAP[cmd], italic: false });
            continue;
          }
          nodes.push({ type: 'sym', value: cmd, italic: false });
          continue;
        }

        if (tok.type === '^' || tok.type === '_') {
          const isSup = tok.type === '^';
          pos++;
          const script = parseAtom();
          const prev = nodes[nodes.length - 1];
          if (prev && prev.type === 'bigop') {
            if (isSup) prev.sup = script;
            else prev.sub = script;
          } else if (prev && prev.type === 'scripts') {
            if (isSup) prev.sup = script;
            else prev.sub = script;
          } else {
            const base = prev ? nodes.pop() : { type: 'text', value: '' };
            nodes.push({
              type: 'scripts',
              base,
              sub: isSup ? null : script,
              sup: isSup ? script : null
            });
          }
          continue;
        }

        pos++;
        nodes.push({
          type: 'text',
          value: tok.value,
          italic: tok.type === 'text' && /^[a-zA-Z]$/.test(tok.value)
        });
      }
      return nodes;
    }

    function readBraceText() {
      if (tokens[pos] && tokens[pos].type === '{') {
        pos++;
        let s = '';
        while (pos < tokens.length && tokens[pos].type !== '}') {
          s += tokens[pos].value;
          pos++;
        }
        if (tokens[pos] && tokens[pos].type === '}') pos++;
        return s;
      }
      const t = tokens[pos];
      if (t) pos++;
      return t ? t.value : '';
    }

    function parseMatrixRows(envName) {
      const rows = [[]];
      while (pos < tokens.length) {
        const tok = tokens[pos];
        if (tok.type === 'cmd' && tok.value === 'end') {
          pos++;
          readBraceText();
          break;
        }
        if (tok.type === 'newline') {
          pos++;
          rows.push([]);
          continue;
        }
        if (tok.type === '&') {
          pos++;
          rows[rows.length - 1].push([]);
          continue;
        }
        const cellNodes = parseGroup(false, true, false);
        const curRow = rows[rows.length - 1];
        if (curRow.length === 0) curRow.push([]);
        curRow[curRow.length - 1].push(...cellNodes);
      }
      return rows;
    }

    function parseAtom() {
      if (pos >= tokens.length) return { type: 'group', children: [] };
      const tok = tokens[pos];
      if (tok.type === '{') {
        pos++;
        return { type: 'group', children: parseGroup(true, false, false) };
      }
      pos++;
      if (tok.type === 'cmd') {
        if (tok.value === 'frac' || tok.value === 'dfrac' || tok.value === 'tfrac') {
          return { type: 'frac', num: parseAtom(), den: parseAtom() };
        }
        if (tok.value === 'sqrt') {
          return { type: 'sqrt', index: null, body: parseAtom() };
        }
        if (Object.prototype.hasOwnProperty.call(BIG_OPS, tok.value)) {
          return { type: 'bigop', symbol: BIG_OPS[tok.value], sub: null, sup: null };
        }
        if (Object.prototype.hasOwnProperty.call(GREEK_MAP, tok.value)) {
          return { type: 'sym', value: GREEK_MAP[tok.value], italic: /^[a-z]/.test(tok.value) };
        }
        if (Object.prototype.hasOwnProperty.call(SYMBOL_MAP, tok.value)) {
          return { type: 'sym', value: SYMBOL_MAP[tok.value], italic: false };
        }
        return { type: 'sym', value: tok.value, italic: false };
      }
      return {
        type: 'text',
        value: tok.value,
        italic: tok.type === 'text' && /^[a-zA-Z]$/.test(tok.value)
      };
    }

    const lines = [[]];
    const all = parseGroup(false, false, false);
    for (const node of all) {
      if (node.type === 'newline') {
        lines.push([]);
      } else {
        lines[lines.length - 1].push(node);
      }
    }
    return lines;
  }

  // --- SVG Layout & Renderer ---
  function layoutNode(node, ctx) {
    const { fontSize, color, strokeWidth } = ctx;

    if (!node) return { width: 0, ascent: 0, descent: 0, svg: '' };

    if (node.type === 'group') {
      return layoutSequence(node.children || [], ctx);
    }

    if (node.type === 'text' || node.type === 'sym' || node.type === 'roman' || node.type === 'bold') {
      const text = node.type === 'roman' || node.type === 'bold'
        ? flattenToPlain(node.body)
        : String(node.value ?? '');
      const italic = node.type === 'bold' ? false : (node.type === 'roman' ? false : Boolean(node.italic));
      const weight = node.type === 'bold' ? '700' : '400';
      const w = estimateTextWidth(text, fontSize, italic);
      const ascent = fontSize * 0.78;
      const descent = fontSize * 0.24;
      const style = italic ? 'font-style:italic;' : '';
      const svg = `<text x="0" y="0" fill="${escapeXml(color)}" font-family="Georgia, 'Times New Roman', serif" font-size="${fontSize}" font-weight="${weight}" style="${style}">${escapeXml(text)}</text>`;
      return { width: w, ascent, descent, svg };
    }

    if (node.type === 'frac') {
      const subCtx = { ...ctx, fontSize: Math.max(10, fontSize * 0.76) };
      const num = layoutNode(node.num, subCtx);
      const den = layoutNode(node.den, subCtx);
      const pad = fontSize * 0.16;
      const width = Math.max(num.width, den.width) + pad * 2;
      const barY = -fontSize * 0.28;
      const numY = barY - fontSize * 0.14 - num.descent;
      const denY = barY + fontSize * 0.16 + den.ascent;
      const numX = (width - num.width) / 2;
      const denX = (width - den.width) / 2;
      const svg = [
        `<g transform="translate(${numX}, ${numY})">${num.svg}</g>`,
        `<line x1="0" y1="${barY}" x2="${width}" y2="${barY}" stroke="${escapeXml(color)}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`,
        `<g transform="translate(${denX}, ${denY})">${den.svg}</g>`
      ].join('');
      return {
        width,
        ascent: Math.max(fontSize * 0.8, -(numY - num.ascent)),
        descent: Math.max(fontSize * 0.25, denY + den.descent),
        svg
      };
    }

    if (node.type === 'sqrt') {
      const inner = layoutNode(node.body, ctx);
      const padX = fontSize * 0.18;
      const padY = fontSize * 0.14;
      const topY = -(inner.ascent + padY);
      const botY = inner.descent + padY * 0.5;
      const hookW = fontSize * 0.52;
      const totalW = hookW + inner.width + padX;

      const pathD = [
        `M 0 ${fontSize * 0.05}`,
        `L ${hookW * 0.38} ${fontSize * 0.02}`,
        `L ${hookW * 0.72} ${botY}`,
        `L ${hookW} ${topY}`,
        `L ${totalW} ${topY}`
      ].join(' ');

      let idxSvg = '';
      if (node.index) {
        const idxSize = Math.max(9, fontSize * 0.55);
        idxSvg = `<text x="0" y="${topY + idxSize * 0.55}" fill="${escapeXml(color)}" font-family="Georgia, 'Times New Roman', serif" font-size="${idxSize}">${escapeXml(node.index)}</text>`;
      }

      const svg = [
        idxSvg,
        `<path d="${pathD}" fill="none" stroke="${escapeXml(color)}" stroke-width="${strokeWidth}" stroke-linejoin="round" stroke-linecap="round"/>`,
        `<g transform="translate(${hookW + padX * 0.4}, 0)">${inner.svg}</g>`
      ].join('');

      return {
        width: totalW,
        ascent: -topY + strokeWidth,
        descent: botY + strokeWidth,
        svg
      };
    }

    if (node.type === 'scripts') {
      const base = layoutNode(node.base, ctx);
      const sCtx = { ...ctx, fontSize: Math.max(9, fontSize * 0.65) };
      const sup = node.sup ? layoutNode(node.sup, sCtx) : { width: 0, ascent: 0, descent: 0, svg: '' };
      const sub = node.sub ? layoutNode(node.sub, sCtx) : { width: 0, ascent: 0, descent: 0, svg: '' };
      const gap = fontSize * 0.05;
      const supY = -(base.ascent * 0.72);
      const subY = base.descent + sub.ascent * 0.45;
      const scriptW = Math.max(sup.width, sub.width);

      const svg = [
        base.svg,
        node.sup ? `<g transform="translate(${base.width + gap}, ${supY})">${sup.svg}</g>` : '',
        node.sub ? `<g transform="translate(${base.width + gap}, ${subY})">${sub.svg}</g>` : ''
      ].join('');

      return {
        width: base.width + gap + scriptW,
        ascent: Math.max(base.ascent, -(supY - sup.ascent)),
        descent: Math.max(base.descent, subY + sub.descent),
        svg
      };
    }

    if (node.type === 'bigop') {
      const opSize = fontSize * (ctx.displayMode ? 1.45 : 1.15);
      const opW = estimateTextWidth(node.symbol, opSize, false);
      const sCtx = { ...ctx, fontSize: Math.max(9, fontSize * 0.6) };
      const sup = node.sup ? layoutNode(node.sup, sCtx) : null;
      const sub = node.sub ? layoutNode(node.sub, sCtx) : null;

      const opAsc = opSize * 0.65;
      const opDesc = opSize * 0.35;
      const width = Math.max(opW, sup ? sup.width : 0, sub ? sub.width : 0) + fontSize * 0.16;
      const opX = (width - opW) / 2;

      const parts = [
        `<text x="${opX}" y="${opDesc * 0.4}" fill="${escapeXml(color)}" font-family="Georgia, 'Times New Roman', serif" font-size="${opSize}">${escapeXml(node.symbol)}</text>`
      ];
      let ascent = opAsc;
      let descent = opDesc;

      if (sup) {
        const supY = -opAsc - sup.descent - fontSize * 0.08;
        parts.push(`<g transform="translate(${(width - sup.width) / 2}, ${supY})">${sup.svg}</g>`);
        ascent = Math.max(ascent, -(supY - sup.ascent));
      }
      if (sub) {
        const subY = opDesc + sub.ascent + fontSize * 0.12;
        parts.push(`<g transform="translate(${(width - sub.width) / 2}, ${subY})">${sub.svg}</g>`);
        descent = Math.max(descent, subY + sub.descent);
      }

      return { width, ascent, descent, svg: parts.join('') };
    }

    if (node.type === 'delim') {
      const inner = layoutSequence(node.children || [], ctx);
      const pad = fontSize * 0.38;
      const top = -inner.ascent - 2;
      const bot = inner.descent + 2;
      const leftPath = drawBracket(node.left, 0, top, bot, pad, color, strokeWidth);
      const rightX = pad + inner.width + fontSize * 0.12;
      const rightPath = drawBracket(node.right, rightX, top, bot, pad, color, strokeWidth);

      return {
        width: rightX + pad,
        ascent: inner.ascent + 2,
        descent: inner.descent + 2,
        svg: `${leftPath}<g transform="translate(${pad * 0.85}, 0)">${inner.svg}</g>${rightPath}`
      };
    }

    if (node.type === 'matrix') {
      const rows = node.rows || [[]];
      const cellCtx = { ...ctx, fontSize: Math.max(11, fontSize * 0.85) };
      const laidRows = rows.map((row) => row.map((cell) => layoutSequence(cell || [], cellCtx)));
      const cols = Math.max(1, ...laidRows.map((r) => r.length));
      const colWidths = new Array(cols).fill(0);
      const rowHeights = laidRows.map((r) => {
        let maxAsc = cellCtx.fontSize * 0.75;
        let maxDesc = cellCtx.fontSize * 0.25;
        for (let c = 0; c < cols; c++) {
          const cell = r[c];
          if (!cell) continue;
          colWidths[c] = Math.max(colWidths[c], cell.width);
          maxAsc = Math.max(maxAsc, cell.ascent);
          maxDesc = Math.max(maxDesc, cell.descent);
        }
        return { asc: maxAsc, desc: maxDesc };
      });

      const colGap = fontSize * 0.45;
      const rowGap = fontSize * 0.25;
      const totalW = colWidths.reduce((a, b) => a + b, 0) + colGap * Math.max(0, cols - 1);
      const totalH = rowHeights.reduce((a, r) => a + r.asc + r.desc, 0) + rowGap * Math.max(0, rows.length - 1);
      const halfH = totalH / 2;

      const parts = [];
      let curY = -halfH;
      for (let r = 0; r < laidRows.length; r++) {
        const rh = rowHeights[r];
        curY += rh.asc;
        let curX = 0;
        for (let c = 0; c < cols; c++) {
          const cell = laidRows[r][c];
          if (cell) {
            const cx = curX + (colWidths[c] - cell.width) / 2;
            parts.push(`<g transform="translate(${cx}, ${curY})">${cell.svg}</g>`);
          }
          curX += colWidths[c] + colGap;
        }
        curY += rh.desc + rowGap;
      }

      const env = node.env || 'pmatrix';
      const pad = fontSize * 0.35;
      const leftChar = env === 'bmatrix' ? '[' : env === 'Bmatrix' ? '{' : env === 'vmatrix' ? '|' : '(';
      const rightChar = env === 'bmatrix' ? ']' : env === 'Bmatrix' ? '}' : env === 'vmatrix' ? '|' : ')';
      const leftSvg = drawBracket(leftChar, 0, -halfH - 4, halfH + 4, pad, color, strokeWidth);
      const rightSvg = drawBracket(rightChar, pad + totalW + fontSize * 0.15, -halfH - 4, halfH + 4, pad, color, strokeWidth);

      return {
        width: pad * 2 + totalW + fontSize * 0.15,
        ascent: halfH + 4,
        descent: halfH + 4,
        svg: `${leftSvg}<g transform="translate(${pad * 0.9}, 0)">${parts.join('')}</g>${rightSvg}`
      };
    }

    return { width: 0, ascent: 0, descent: 0, svg: '' };
  }

  function drawBracket(ch, x, top, bot, w, color, strokeWidth) {
    if (ch === '.') return '';
    const mid = (top + bot) / 2;
    const inset = w * 0.65;
    if (ch === '(') {
      return `<path d="M ${x + inset} ${top} Q ${x} ${mid} ${x + inset} ${bot}" fill="none" stroke="${escapeXml(color)}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`;
    }
    if (ch === ')') {
      return `<path d="M ${x} ${top} Q ${x + inset} ${mid} ${x} ${bot}" fill="none" stroke="${escapeXml(color)}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`;
    }
    if (ch === '[') {
      return `<path d="M ${x + inset} ${top} L ${x + 1} ${top} L ${x + 1} ${bot} L ${x + inset} ${bot}" fill="none" stroke="${escapeXml(color)}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`;
    }
    if (ch === ']') {
      return `<path d="M ${x} ${top} L ${x + inset} ${top} L ${x + inset} ${bot} L ${x} ${bot}" fill="none" stroke="${escapeXml(color)}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`;
    }
    if (ch === '|') {
      return `<line x1="${x + inset * 0.5}" y1="${top}" x2="${x + inset * 0.5}" y2="${bot}" stroke="${escapeXml(color)}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`;
    }
    return '';
  }

  function flattenToPlain(node) {
    if (!node) return '';
    if (node.type === 'group') return (node.children || []).map(flattenToPlain).join('');
    if (node.type === 'text' || node.type === 'sym') return String(node.value ?? '');
    if (node.body) return flattenToPlain(node.body);
    return '';
  }

  function layoutSequence(nodes, ctx) {
    const gap = ctx.fontSize * 0.08;
    let x = 0;
    let ascent = ctx.fontSize * 0.72;
    let descent = ctx.fontSize * 0.22;
    const parts = [];

    for (const n of nodes) {
      const l = layoutNode(n, ctx);
      parts.push(`<g transform="translate(${x}, 0)">${l.svg}</g>`);
      x += l.width + gap;
      ascent = Math.max(ascent, l.ascent);
      descent = Math.max(descent, l.descent);
    }

    return {
      width: Math.max(0, x - gap),
      ascent,
      descent,
      svg: parts.join('')
    };
  }

  function renderFormulaSvgString(latex, displayMode = true, color = '#000000', scale = 1) {
    const safeScale = Math.min(8, Math.max(0.25, Number(scale) || 1));
    const fontSize = 20 * safeScale;
    const strokeWidth = Math.max(1.2, fontSize * 0.065);
    const padX = fontSize * 0.4;
    const padY = fontSize * 0.35;
    const lineGap = fontSize * 0.45;

    const lines = parseFormula(latex);
    const ctx = {
      fontSize,
      color: color || '#000000',
      strokeWidth,
      displayMode: Boolean(displayMode)
    };

    const laidLines = lines.map((line) => layoutSequence(line, ctx));
    const maxW = Math.max(20, ...laidLines.map((l) => l.width));

    let curY = padY;
    const lineGroups = [];
    for (let i = 0; i < laidLines.length; i++) {
      const l = laidLines[i];
      curY += l.ascent;
      const offsetX = displayMode ? padX + (maxW - l.width) / 2 : padX;
      lineGroups.push(`<g transform="translate(${offsetX}, ${curY})">${l.svg}</g>`);
      curY += l.descent + (i < laidLines.length - 1 ? lineGap : 0);
    }

    const totalW = Math.ceil(maxW + padX * 2);
    const totalH = Math.ceil(curY + padY);

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">`,
      lineGroups.join(''),
      `</svg>`
    ].join('');
  }

  function createSvgElement(latex, displayMode = true, color = '#000000', scale = 1) {
    const container = document.createElement('div');
    container.style.display = 'inline-block';
    container.style.lineHeight = '0';
    try {
      container.innerHTML = renderFormulaSvgString(latex, displayMode, color, scale);
    } catch (err) {
      container.style.lineHeight = 'normal';
      container.style.color = '#ff4d4f';
      container.style.fontSize = '12px';
      container.textContent = `Formula Error: ${err.message}`;
    }
    return container;
  }

  class FormulaContent {
    constructor(latex, displayMode = true, color = '#000000', scale = 1) {
      this.latex = String(latex ?? '');
      this.displayMode = Boolean(displayMode);
      this.color = color || '#000000';
      this.scale = Math.min(8, Math.max(0.25, Number(scale) || 1));
    }

    toReporterContent() {
      return createSvgElement(this.latex, this.displayMode, this.color, this.scale);
    }

    toMonitorContent() {
      return createSvgElement(this.latex, this.displayMode, this.color, this.scale);
    }

    toString() {
      return this.latex;
    }
  }

  class OfflineLatexExtension {
    getInfo() {
      return {
        id: 'katexRenderer',
        name: 'LaTeX (Offline SVG)',
        color1: '#00A86B',
        color2: '#008554',
        blocks: [
          {
            opcode: 'renderFormula',
            blockType: Scratch.BlockType.REPORTER,
            text: 'Render [MODE] [LATEX] ; Color [COLOR] ; Scale [SCALE]',
            arguments: {
              MODE: {
                type: Scratch.ArgumentType.STRING,
                menu: 'modeMenu',
                defaultValue: 'block'
              },
              LATEX: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: '\\int_0^\\infty e^{-x^2} dx = \\frac{\\sqrt{\\pi}}{2}'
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
            text: 'Export [MODE] [LATEX] as [FORMAT] ; Color [COLOR] ; Scale [DPI]',
            arguments: {
              MODE: {
                type: Scratch.ArgumentType.STRING,
                menu: 'modeMenu',
                defaultValue: 'block'
              },
              LATEX: {
                type: Scratch.ArgumentType.STRING,
                defaultValue: '\\sqrt{a^2 + b^2}'
              },
              FORMAT: {
                type: Scratch.ArgumentType.STRING,
                menu: 'formatMenu',
                defaultValue: 'svg'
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
            text: 'Renderer ready?'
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
              { text: 'SVG (Data URL)', value: 'svg' },
              { text: 'PNG (Data URL)', value: 'png' }
            ]
          }
        }
      };
    }

    renderFormula(args) {
      const displayMode = String(args.MODE).toLowerCase() !== 'inline';
      return new FormulaContent(args.LATEX, displayMode, args.COLOR, args.SCALE);
    }

    async exportAsDataURL(args) {
      const displayMode = String(args.MODE).toLowerCase() !== 'inline';
      const scale = Math.min(6, Math.max(1, Number(args.DPI) || 3));
      const svgString = renderFormulaSvgString(args.LATEX, displayMode, args.COLOR, 1);
      const svgDataUrl = 'data:image/svg+xml;base64,' + toBase64Utf8(svgString);

      if (String(args.FORMAT).toLowerCase() !== 'png') {
        return svgDataUrl;
      }

      return await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const w = Math.max(1, Math.round((img.naturalWidth || 100) * scale));
          const h = Math.max(1, Math.round((img.naturalHeight || 50) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(svgDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          try {
            resolve(canvas.toDataURL('image/png'));
          } catch (_) {
            resolve(svgDataUrl);
          }
        };
        img.onerror = () => resolve(svgDataUrl);
        img.src = svgDataUrl;
      });
    }

    isReady() {
      return true;
    }
  }

  Scratch.extensions.register(new OfflineLatexExtension());
})(Scratch);
