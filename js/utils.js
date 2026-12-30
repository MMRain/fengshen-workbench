(function (root) {
  'use strict';
  const WB = root.WB = root.WB || {};

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;';
    });
  }

  function clone(obj) {
    return obj == null ? obj : JSON.parse(JSON.stringify(obj));
  }

  function uid(prefix) {
    const t = Date.now().toString(36);
    const r = Math.random().toString(36).slice(2, 6);
    return (prefix || 'id') + '_' + t + r;
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function debounce(fn, wait) {
    let timer = null;
    return function () {
      const args = arguments;
      const self = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(self, args); }, wait);
    };
  }

  function nowISO() {
    return new Date().toISOString();
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  function fmtDateTime(value, withTime) {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    const date = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    if (withTime === false) return date;
    return date + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(String(str));
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const clean = String(b64 || '').replace(/\s+/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function initial(name) {
    const s = String(name == null ? '' : name).replace(/^[“"'《【\s]+/, '');
    return s ? s.charAt(0) : '?';
  }

  function hexToRgba(hex, alpha) {
    const h = String(hex || '').replace('#', '');
    const full = h.length === 3 ? h.split('').map(function (c) { return c + c; }).join('') : h;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return 'rgba(160,160,160,' + alpha + ')';
    const n = parseInt(full, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
  }

  function truncate(text, max) {
    const s = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if (s.length <= max) return s;
    return s.slice(0, Math.max(0, max - 1)) + '…';
  }

  function highlight(text, query) {
    const safe = escapeHtml(text == null ? '' : text);
    const q = String(query || '').trim();
    if (!q) return safe;
    const lower = safe.toLowerCase();
    const qLower = escapeHtml(q).toLowerCase();
    if (!qLower) return safe;
    let out = '';
    let from = 0;
    let idx = lower.indexOf(qLower, from);
    while (idx !== -1) {
      out += safe.slice(from, idx) + '<mark>' + safe.slice(idx, idx + qLower.length) + '</mark>';
      from = idx + qLower.length;
      idx = lower.indexOf(qLower, from);
    }
    out += safe.slice(from);
    return out;
  }

  function splitLines(text) {
    return String(text == null ? '' : text).split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function includesText(haystack, needle) {
    const q = String(needle || '').trim().toLowerCase();
    if (!q) return true;
    return String(haystack == null ? '' : haystack).toLowerCase().indexOf(q) !== -1;
  }

  WB.U = {
    escapeHtml: escapeHtml, esc: escapeHtml, clone: clone, uid: uid, clamp: clamp, debounce: debounce,
    nowISO: nowISO, fmtDateTime: fmtDateTime, utf8ToBase64: utf8ToBase64, base64ToUtf8: base64ToUtf8,
    downloadFile: downloadFile, initial: initial, hexToRgba: hexToRgba, truncate: truncate,
    highlight: highlight, splitLines: splitLines, includesText: includesText
  };
})(typeof window !== 'undefined' ? window : globalThis);
