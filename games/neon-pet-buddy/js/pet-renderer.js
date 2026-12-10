(function (global) {
  'use strict';

  function drawPetRoom(ctx, w, h, state, save, wardrobeList) {
    const bgItem = wardrobeList.find((x) => x.id === save.equipped.bg) || wardrobeList.find((x) => x.id === 'bg_loft');
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, bgItem.top);
    grad.addColorStop(1, bgItem.bot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Room floor & neon window
    ctx.fillStyle = 'rgba(0, 243, 255, 0.08)';
    ctx.fillRect(0, h - 95, w, 95);
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h - 95);
    ctx.lineTo(w, h - 95);
    ctx.stroke();

    // Decorative window
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
    ctx.fillStyle = 'rgba(10, 18, 42, 0.7)';
    ctx.fillRect(w * 0.65, 36, 130, 88);
    ctx.strokeRect(w * 0.65, 36, 130, 88);

    // Stars in window
    ctx.fillStyle = '#facc15';
    ctx.fillRect(w * 0.65 + 24, 58, 4, 4);
    ctx.fillRect(w * 0.65 + 78, 72, 4, 4);
    ctx.fillRect(w * 0.65 + 102, 50, 3, 3);

    // Zippy position & animation state
    const colorItem = wardrobeList.find((x) => x.id === save.equipped.color);
    const bodyColor = colorItem ? colorItem.val : '#00f3ff';
    const px = state.petPos.x;
    const py = state.petPos.y + state.petOffsetY;
    const t = state.time;

    const scaleY = save.sleeping ? 0.92 : 1 + Math.sin(t * 3.5) * 0.03 + (state.anim === 'jump' ? 0.1 : 0);
    const scaleX = 2 - scaleY;

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(scaleX, scaleY);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 66 - state.petOffsetY, 54, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ears
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.ellipse(-34, -54, 14, 24, -0.25, 0, Math.PI * 2);
    ctx.ellipse(34, -54, 14, 24, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Main body
    ctx.shadowColor = bodyColor;
    ctx.shadowBlur = 18;
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Scarf outfit
    if (save.equipped.outfit === 'outfit_scarf') {
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.roundRect(-42, 34, 84, 16, 8);
      ctx.fill();
    }

    // Eyes (blinking / sleeping / happy / angry / surprised)
    const isBlink = Math.sin(t * 1.9) > 0.96;
    ctx.fillStyle = '#050714';
    ctx.strokeStyle = '#050714';
    ctx.lineWidth = 4;

    if (save.sleeping || isBlink) {
      ctx.beginPath();
      ctx.moveTo(-28, -8); ctx.lineTo(-12, -8);
      ctx.moveTo(12, -8); ctx.lineTo(28, -8);
      ctx.stroke();
    } else if (state.anim === 'happy' || state.anim === 'laugh') {
      ctx.beginPath();
      ctx.arc(-20, -6, 8, Math.PI, 0);
      ctx.arc(20, -6, 8, Math.PI, 0);
      ctx.stroke();
    } else {
      const rEye = state.anim === 'surprised' ? 10 : 8;
      ctx.beginPath();
      ctx.arc(-20, -10, rEye, 0, Math.PI * 2);
      ctx.arc(20, -10, rEye, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-18, -13, 3, 0, Math.PI * 2);
      ctx.arc(22, -13, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glasses
    if (save.equipped.glasses === 'glass_shades') {
      ctx.fillStyle = 'rgba(5, 7, 20, 0.88)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-35, -20, 28, 16);
      ctx.strokeRect(-35, -20, 28, 16);
      ctx.fillRect(7, -20, 28, 16);
      ctx.strokeRect(7, -20, 28, 16);
      ctx.beginPath(); ctx.moveTo(-7, -12); ctx.lineTo(7, -12); ctx.stroke();
    }

    // Mouth
    ctx.strokeStyle = '#050714';
    ctx.fillStyle = '#050714';
    ctx.lineWidth = 3.5;
    if (state.anim === 'eat' || state.anim === 'surprised') {
      ctx.beginPath();
      ctx.arc(0, 18, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (save.needs.happiness < 35 || state.anim === 'sad') {
      ctx.beginPath();
      ctx.arc(0, 26, 14, Math.PI + 0.3, -0.3);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 12, 16, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }

    // Hat
    if (save.equipped.hat === 'hat_cap') {
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(0, -48, 34, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(-10, -52, 52, 8);
    } else if (save.equipped.hat === 'hat_crown') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-26, -50);
      ctx.lineTo(-20, -76);
      ctx.lineTo(-6, -58);
      ctx.lineTo(0, -82);
      ctx.lineTo(6, -58);
      ctx.lineTo(20, -76);
      ctx.lineTo(26, -50);
      ctx.closePath();
      ctx.fill();
    }

    // Sleeping Zzz
    if (save.sleeping) {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 18px sans-serif';
      const floatY = -75 - ((t * 20) % 25);
      ctx.fillText('Zzz', 38, floatY);
    }

    ctx.restore();

    // Particles
    state.particles.forEach((pt) => {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, 5, 5);
    });
  }

  global.drawNeonPetRoom = drawPetRoom;
})(window);
