(function (global) {
  'use strict';

  const COLORS = [
    { id: 'cyan',    hex: '#00f3ff', glow: '#38bdf8', label: 'Cyan' },
    { id: 'pink',    hex: '#ff2a85', glow: '#fb7185', label: 'Pink' },
    { id: 'purple',  hex: '#a855f7', glow: '#e879f9', label: 'Purple' },
    { id: 'gold',    hex: '#facc15', glow: '#fef08a', label: 'Gold' },
    { id: 'emerald', hex: '#22c55e', glow: '#4ade80', label: 'Emerald' },
    { id: 'orange',  hex: '#f97316', glow: '#fdba74', label: 'Orange' }
  ];

  const SPECIALS = {
    RAINBOW:   'rainbow',
    BOMB:      'bomb',
    LIGHTNING: 'lightning',
    FROZEN:    'frozen',
    WILD:      'wild',
    BONUS:     'bonus'
  };

  function getColorDef(colorId) {
    return COLORS.find((c) => c.id === colorId) || COLORS[0];
  }

  function createBubble(colorId, special = null) {
    return {
      color: colorId,
      special,
      hp: special === SPECIALS.FROZEN ? 2 : 1
    };
  }

  function drawBubble(ctx, x, y, r, bubble, time) {
    if (!bubble) return;
    ctx.save();
    ctx.translate(x, y);

    let fill = getColorDef(bubble.color).hex;
    let glow = getColorDef(bubble.color).glow;

    if (bubble.special === SPECIALS.RAINBOW || bubble.special === SPECIALS.WILD) {
      const hue = ((time || 0) * 140) % 360;
      fill = `hsl(${hue}, 95%, 58%)`;
      glow = fill;
    } else if (bubble.special === SPECIALS.BOMB) {
      fill = '#1e293b';
      glow = '#ef4444';
    }

    ctx.shadowBlur = 12;
    ctx.shadowColor = glow;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Rim & specular highlight
    ctx.lineWidth = bubble.special ? 2.5 : 1.8;
    ctx.strokeStyle = bubble.special === SPECIALS.BOMB ? '#ef4444' : 'rgba(255,255,255,0.72)';
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.3, r * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Special icons
    if (bubble.special) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.floor(r * 0.85)}px Orbitron, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const icon =
        bubble.special === SPECIALS.BOMB ? '💣' :
        bubble.special === SPECIALS.LIGHTNING ? '⚡' :
        bubble.special === SPECIALS.RAINBOW ? '★' :
        bubble.special === SPECIALS.WILD ? '?' :
        bubble.special === SPECIALS.BONUS ? '+50' :
        bubble.special === SPECIALS.FROZEN ? (bubble.hp > 1 ? '❄' : '💧') : '';
      if (icon) {
        if (bubble.special === SPECIALS.BONUS) ctx.font = `bold ${Math.floor(r * 0.52)}px Orbitron, sans-serif`;
        ctx.fillText(icon, 0, 1);
      }
    }

    ctx.restore();
  }

  global.NEON_BUBBLE_DEF = {
    COLORS,
    SPECIALS,
    getColorDef,
    createBubble,
    drawBubble
  };
})(window);
