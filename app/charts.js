// HomeLedger charts: two small hand-drawn canvas charts, no library.
// drawDonut(canvas, slices) — slices are {label, value, color}.
// drawBars(canvas, series) — series are {label, income, spent}.

(function () {
  function drawDonut(canvas, slices) {
    var ctx = canvas.getContext('2d');
    var dpr = window.devicePixelRatio || 1;
    var size = 220;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    var total = slices.reduce(function (s, x) { return s + x.value; }, 0);
    var cx = size / 2, cy = size / 2, r = size / 2 - 8, inner = r - 34;
    if (total <= 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#ece4cf';
      ctx.fill();
    } else {
      var angle = -Math.PI / 2;
      slices.forEach(function (s) {
        var sweep = (s.value / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, angle, angle + sweep);
        ctx.closePath();
        ctx.fillStyle = s.color;
        ctx.fill();
        angle += sweep;
      });
    }
    ctx.beginPath();
    ctx.arc(cx, cy, inner, 0, Math.PI * 2);
    ctx.fillStyle = '#fffdf6';
    ctx.fill();
    ctx.fillStyle = '#22302a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Total spent', cx, cy - 4);
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('₦' + Math.round(total).toLocaleString('en-NG'), cx, cy + 18);
  }

  function drawBars(canvas, series) {
    var ctx = canvas.getContext('2d');
    var dpr = window.devicePixelRatio || 1;
    var w = 640, h = 280;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    var max = 0;
    series.forEach(function (s) {
      max = Math.max(max, s.income, s.spent);
    });
    if (max <= 0) max = 1;
    var padL = 70, padB = 34, padT = 14;
    var plotH = h - padT - padB;
    var slot = (w - padL - 10) / series.length;
    var barW = Math.min(34, slot / 3);

    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#6b7a70';
    ctx.textAlign = 'right';
    for (var g = 0; g <= 4; g++) {
      var v = (max * g) / 4;
      var y = padT + plotH - (plotH * g) / 4;
      ctx.fillText('₦' + Math.round(v / 1000) + 'k', padL - 8, y + 4);
      ctx.strokeStyle = '#e3d9c2';
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - 10, y);
      ctx.stroke();
    }

    series.forEach(function (s, i) {
      var x0 = padL + slot * i + slot / 2;
      var ih = (s.income / max) * plotH;
      var sh = (s.spent / max) * plotH;
      ctx.fillStyle = '#2e6b4f';
      ctx.fillRect(x0 - barW - 3, padT + plotH - ih, barW, ih);
      ctx.fillStyle = '#c97b4a';
      ctx.fillRect(x0 + 3, padT + plotH - sh, barW, sh);
      ctx.fillStyle = '#22302a';
      ctx.textAlign = 'center';
      ctx.fillText(s.label, x0, h - 12);
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = '#2e6b4f';
    ctx.fillRect(padL, 2, 12, 12);
    ctx.fillStyle = '#22302a';
    ctx.fillText('Income', padL + 16, 12);
    ctx.fillStyle = '#c97b4a';
    ctx.fillRect(padL + 80, 2, 12, 12);
    ctx.fillStyle = '#22302a';
    ctx.fillText('Spending', padL + 96, 12);
  }

  window.Charts = { drawDonut: drawDonut, drawBars: drawBars };
})();
