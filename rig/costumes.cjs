// Seam lines for A01, in the original 941 x 1672 plane. R/L are the
// performer's right and left, not the viewer's.
const { surface, paint, ramp, clip, smooth } = require('./plates.cjs');
const foxSleeves = [
  'M331 369 Q313 428 269 501 L273 519 L255 551 L262 554 L240 602 Q181 675 176 703 L183 734 L169 750 L155 772 L173 786 L145 815 L131 841 L122 879 Q131 878 139 857 Q141 876 149 885 L150 861 L163 875 L161 863 L170 865 L167 856 L159 858 Q158 851 153 846 Q158 831 172 825 L159 852 L160 861 L169 855 L193 825 L206 800 L251 813 L242 760 L283 754 Q307 672 336 575 L349 504 L365 392 Z',
  'M566 371 L578 367 L603 431 L624 486 L640 511 L627 520 L637 548 L638 568 L639 589 L625 579 Q682 663 704 699 L700 737 L714 747 L711 764 L726 778 L708 796 Q734 821 739 852 L739 891 Q733 889 729 867 L713 891 L711 881 L704 884 L708 871 L698 868 L701 865 L709 865 Q720 843 698 830 L709 858 L707 866 L701 861 L674 825 L666 813 L626 817 L636 771 L591 758 Q565 694 551 566 L534 505 L544 387 Z',
];
const moonSleeves = [
  'M380 551 Q357 596 294 627 L222 739 Q219 751 235 775 L204 780 L205 794 L196 802 Q199 819 218 825 L218 830 L230 833 L210 875 L215 918 L225 958 L261 952 L262 916 L251 912 L270 860 L270 839 L298 831 L298 819 L310 817 L296 792 L325 772 L348 706 L368 656 L378 620 Z',
  'M560 550 Q602 608 663 631 L728 741 Q733 756 716 774 L739 782 L751 791 L738 816 L719 830 L735 874 L725 958 L682 955 L685 916 L695 911 L680 861 L680 839 L640 839 L653 791 L610 764 L596 715 L583 684 L565 632 Z',
];
function back(t) {
  const { fox, front, save, layer, A } = t;
  const hair = surface([0, 206, 941, fox ? 766 : 740]),
    c = hair.c;
  // Rebuild the occluded inner mass. Front-facing curls retain all the
  // negative space of the original artwork around the outside of the arms.
  const d = fox
    ? 'M335 226 Q310 364 209 555 Q112 742 197 914 L305 784 L633 772 L757 865 Q785 745 698 549 Q599 345 541 220 Z'
    : 'M386 225 C358 438 204 486 190 687 Q193 787 304 850 L694 844 C813 705 673 477 587 220 Z';
  clip(c, d, () => {
    c.fillStyle = ramp(
      c,
      100,
      350,
      816,
      330,
      fox
        ? ['#1e1d28', '#404061', '#18192a', '#373553', '#131423', '#3b405d', '#252336']
        : ['#b4b3e3', '#a8b0e1', '#d5d3f2', '#8785b5', '#b3b3d9', '#bcbde4', '#bab6d6'],
    );
    c.fillRect(0, 200, 941, 800);
    for (let i = -37; i < 38; i++) {
      const cx = fox ? 445 : 477,
        x = cx + i * 3.2;
      c.strokeStyle = i % 4 ? '#37305522' : '#bcbada14';
      c.lineWidth = 1 + ((i + 37) % 6);
      c.beginPath();
      c.moveTo(x, 205);
      c.bezierCurveTo(x, 413, x + i * 9, 654, x + i * 6, 922);
      c.stroke();
    }
  });
  const outer = fox
    ? 'M0 235 H335 Q310 350 323 363 Q300 410 262 478 L244 540 L221 601 L169 691 L152 750 L122 793 L112 837 L110 866 Q127 909 175 950 L157 970 H0 Z M550 218 H941 V909 L815 855 L742 795 L718 735 L686 638 L665 586 L656 490 L589 365 L572 345 Z'
    : 'M0 238 H365 L356 382 Q339 448 296 521 L234 622 L209 661 L205 691 L96 840 L85 888 L144 924 H0 Z M593 239 H941 V927 L819 920 L850 851 L741 692 L755 662 L682 519 L617 370 Z';
  hair.draw(front, outer);
  if (fox) {
    // Complete the strands behind the viewer-left fingertips.
    for (const [d, colors] of [
      ['M267 476 C119 689 28 780 123 875 C39 767 173 654 267 476', ['#151522', '#363750', '#454770']],
      ['M251 511 C176 659 45 768 138 902 C61 788 202 656 251 511', ['#121522', '#20222e', '#4c5371']],
      ['M260 502 C213 646 74 817 175 931 Q123 883 166 783 Q218 642 260 502', ['#1e1c2b', '#262639', '#4c5371']],
      ['M243 558 Q91 851 178 938 Q113 857 243 558', ['#1b1724', '#252638', '#475276']],
    ])
      paint(c, d, ramp(c, 145, 601, 133, 894, colors));
  }

  hair.pixels((x, y, a, i) => {
    const outside = Math.abs(x - (fox ? 445 : 477));
    a[i + 3] *= smooth(fox ? 263 : 298, fox ? 324 : 368, y);
    // White enclosed islands beside the shoulders are background paper.
    if (y < 460 && outside > (fox ? 118 : 134)) {
      const white = Math.min(a[i], a[i + 1], a[i + 2]);
      a[i + 3] *= smooth(252, fox ? 116 : 236, white);
    }
    if (fox && x > 542 && y < 320 && a[i] > 119) a[i + 3] *= smooth(269, 332, y);
    if (fox && y > 700 && x < 170) a[i + 3] *= smooth(152, 97, a[i]) * smooth(965, 902, y);
  });
  save('hair_back', hair, A);
  layer('back_curtain', 'hair_back', {
    grid: [46, 54],
    crownRange: [0, 0.34],
    waveStart: 0.14,
    headZ: -0.055,
    bodyZ: -0.06,
    ampX: fox ? 52 : 65,
    ampY: 21,
    yawLag: 9,
    rippleX: fox ? 7 : 12,
    rippleY: 5,
  });
}
function torso(t) {
  const { front, fox, A, save, layer, ax } = t;
  const cloth = surface([0, 282, 941, 1390]),
    c = cloth.c;
  if (fox) {
    // Under the tail the right edge of the skirt is hidden. Extend the
    // pleats with material from the matching, visible side of this very skirt.
    const skirt = surface(cloth.rect);
    // The dark inner pleat meets the ruffles at a different x coordinate
    // on each side. Align both edges before mirroring the obscured flounce.
    skirt.draw(
      front,
      'M325 753 L225 870 L175 947 L111 1042 L121 1066 L44 1174 L56 1202 L25 1257 L48 1290 L29 1302 L27 1350 H331 Z',
    );
    const sample = skirt.c.getImageData(0, 0, 941, 1390).data;
    cloth.pixels((x, y, a, k) => {
      if (x < 635 || y < 865 || y > 1326 || x > 910) return;
      const fade = smooth(1030, 1220, y),
        v = smooth(652, 892, x);
      const source = 860 + 60 * smooth(865, 1037, y) - x - 91 * fade * (1 - v);
      const p = 4 * (Math.round(Math.max(0, source)) + 941 * Math.floor(y - 282));
      if (!sample[p + 3]) return;
      for (let j = 0; j < 4; j++) a[k + j] = sample[p + j];
      if (y < 956) a[k + 3] *= smooth(865, 918, y);
      // Continue the narrow shadow down the outer turned-back hem.
      if (y > 1032 && y < 1151 && x > 778 && a[k] > 120 && a[k + 2] - a[k] < 14) {
        a[k] = 42;
        a[k + 1] = 43;
        a[k + 2] = 66;
      }
    });
    const dress =
      'M320 372 L376 355 L393 335 H518 L563 359 L571 373 L551 487 L535 581 Q564 718 609 784 L690 935 Q723 982 730 1010 L752 1086 L729 1110 L742 1105 Q739 1137 706 1153 L726 1147 L701 1188 L718 1182 L682 1268 L700 1249 L691 1300 L711 1313 L795 1283 L853 1236 L941 1225 V1672 H0 V1101 L99 1042 L170 951 L192 911 L217 874 L245 829 L270 777 L295 733 L328 666 L355 545 Z';
    cloth.draw(front, dress);
  } else {
    const dress =
      'M356 380 Q344 398 338 414 L273 548 L209 652 Q204 669 227 691 L192 746 L194 756 L98 853 Q88 879 122 899 L129 907 L94 955 L100 1007 L87 1035 L139 1100 L0 1135 V1672 H941 V992 L840 931 L791 907 Q847 877 835 850 L756 760 L761 750 L731 691 Q757 671 749 654 L690 554 C638 470 636 420 611 380 L552 355 L494 343 L465 341 L394 361 Z';
    cloth.draw(front, dress);

    // Keep the outer cloak continuous. Replace only the area hidden behind
    // the sleeves, with a soft seam in the dark fabric.
    const mask = surface(cloth.rect);
    for (const path of moonSleeves) paint(mask.c, path, 'white', 'white', 5);
    const wm = mask.c.getImageData(0, 0, 941, 1390).data;
    cloth.pixels((x, y, a, k) => {
      if (y < 615 || y > 970) return;
      const u = (x < 470 ? x : 952 - x) + 0.302 * (y - 750);
      // The folds run down and out from the waist, including under both hands.
      const tone = 29 + 6 * Math.sin(u * 0.13) + 6 * Math.cos(u * 0.043) + 3 * Math.cos(u * 0.57);
      const uv = x < 470 ? x : 952 - x;
      const fade = smooth(817, 868, y) * smooth(977, 944, y) * smooth(187, 222, uv) * smooth(293, 250, uv);
      const f = Math.max(fade, (smooth(626, 642, y) * smooth(35, 76, a[k]) * wm[k + 3]) / 255);
      for (let j = 0; j < 3; j++) a[k + j] += (tone + [6, 8, 37][j] - a[k + j]) * f;
    });
  }
  // Crossfade the underlying A01 hair into the moving locks above the
  // shoulders, without softening the raised collar or the ruffle edge.
  cloth.pixels((x, y, a, k) => {
    const dist = Math.abs(x - ax),
      v = fox ? 345 : 363;
    if (y > v + 55) return;
    const start = v + (dist - 72) * 0.22;
    const w = smooth(23, 52, dist) * smooth(136, 98, dist);
    a[k + 3] *= 1 - w * (1 - smooth(start - 9, start + 24, y));
  });
  const trinkets = pendants(t, cloth);
  save('torso_legs', cloth, A);
  layer('torso_dome', 'torso_legs', {
    grid: [46, 70],
    domeCenterX: A(ax, 0)[0],
    domeHalfW: 159,
    domeYRange: [530, 637, 829, 978],
    chinShadow: { alpha: 0 },
  });
  trinkets();
}
// Each row of a hidden fabric strip is continued from its two visible
// edges. Preserve the original instrument, enamel tag and silver mountings.
function pendants(t, cloth) {
  const { fox, front, A, save, layer } = t;
  const ornaments = fox
    ? [
        [
          'waist_crystal',
          [446, 635, 54, 195],
          [472, 639],
          0.45,
          'M469 638 L477 640 L478 660 L491 682 L476 705 L486 716 L478 732 L483 813 L452 826 L464 731 L455 717 L468 703 L452 684 L467 666 Z',
        ],
      ]
    : [
        [
          'flute',
          [546, 653, 146, 499],
          [565, 667],
          0.23,
          'M560 675 L566 671 L573 680 L585 725 L593 725 L602 770 L611 789 L614 812 L627 861 L646 957 L661 1028 L659 1035 L685 1132 L663 1136 L642 1036 L638 1032 L611 907 L599 860 L588 812 L582 790 L584 786 L574 743 L576 733 Z',
        ],
        [
          'waist_tag',
          [508, 711, 87, 256],
          [547, 727],
          0.49,
          'M541 731 L554 730 L555 797 L575 798 L588 898 L567 899 L562 892 L543 895 L540 924 L555 955 L526 958 L529 925 L531 894 L526 894 L515 807 L539 803 Z',
        ],
      ];
  const pending = [];
  for (const [tex, rect, anchor, gain, d] of ornaments) {
    const part = surface(rect);
    part.draw(front, d);
    const [x, y, w, h] = rect,
      mask = surface(rect);
    paint(mask.c, d, 'white');
    const a = mask.c.getImageData(0, 0, w, h).data;
    const img = cloth.c.getImageData(x, y - 282, w, h),
      buf = img.data;
    for (let v = 0; v < h; v++) {
      let l = 0,
        r = w - 1;
      const offset = (u) => 4 * (v * w + u);
      while (l < w && !a[offset(l) + 3]) l++;
      while (r >= 0 && !a[offset(r) + 3]) r--;
      if (l >= r) continue;
      const lo = Math.max(0, l - 2),
        hi = Math.min(w - 1, r + 2);
      for (let u = l; u <= r; u++) {
        const weight = smooth(l, r, u),
          k = offset(u);
        for (let j = 0; j < 3; j++)
          buf[k + j] = buf[offset(lo) + j] * (1 - weight) + buf[offset(hi) + j] * weight;
      }
    }
    cloth.c.save();
    cloth.c.resetTransform();
    cloth.c.putImageData(img, x, y - 282);
    cloth.c.restore();
    save(tex, part, A);
    pending.push(() =>
      layer('dangling_charm', tex, {
        attach: 'body',
        pivot: A(...anchor),
        spring: tex === 'flute' ? 'charmR' : 'charmL',
        swingGain: gain,
        rollGain: -gain * 0.5,
        pivotAll: true,
        depthZ: 0.08,
        grid: [9, 24],
      }),
    );
  }
  return () => pending.forEach((add) => add());
}
function arms(t) {
  const { front, fox, save, layer, A } = t;
  for (const [i, shape] of (fox ? foxSleeves : moonSleeves).entries()) {
    const side = i ? 'L' : 'R',
      key = 'arm_std_' + side;
    const rect = fox ? [i ? 515 : 100, 350, 280, 555] : [i ? 537 : 177, 545, 225, 436];
    const s = surface(rect);
    s.draw(front, shape);
    s.pixels((x, y, a, k) => {
      if (!a[k + 3]) return;
      // The hands are against a dark textile or fur. Use the colour separation
      // only at these boundaries, preserving the sleeve badges and black lace.
      const lum = 0.45 * a[k] + 0.4 * a[k + 1] + 0.15 * a[k + 2];
      if (fox && y > 814) return;
      if (!fox || y > 585) {
        if (!fox) {
          if (y > 927 && i && x < 688) a[k + 3] = 0;
          if (y < 754 && y > 644 && lum < 156 && Math.abs(x - 477) < 159) a[k + 3] *= smooth(102, 154, lum);
          if (y < 634) a[k + 3] *= smooth(606, 626, y);
          if (y > 720 && y < 821 && Math.abs(x - 477) > 270 && lum < 167) a[k + 3] *= smooth(105, 162, lum);
        }
        const hand = y > (fox ? 806 : 833);
        const skipBow = fox && y > 717 && y < 777 && Math.abs(x - (i ? 676 : 200)) < 22;
        if (!skipBow) a[k + 3] *= smooth(hand ? 63 : 74, hand ? 117 : 125, lum);
        if (hand && a[k + 2] > a[k] + 6 && lum < 105) a[k + 3] *= smooth(77, 105, lum);
      }
      if (fox && y < 585) {
        const xEdge = i ? x : 885 - x;
        if (y < 498 && (xEdge > 625 || !i)) a[k + 3] *= smooth(64, 135, lum);
        if (y > 537 && y < 581 && xEdge > 629) a[k + 3] *= smooth(65, 125, lum);
        if (y > 559 && xEdge < 594) a[k + 3] *= smooth(72, 130, lum);
      }
    });
    save(key, s, A);
    if (fox) {
      // In the reading pose the bent sleeves cover the lower arms.
      const upper = surface([i ? 515 : 210, 350, 177, 248]);
      upper.c.drawImage(s.canvas, rect[0], rect[1]);
      upper.pixels((x, y, a, k) => {
        const hem = i ? 527 + 0.32 * (x - 548) : 550;
        a[k + 3] *= smooth(hem + 5, hem - 2, y);
        if (i && x > 614 && y > 502) a[k + 3] *= smooth(636, 619, x);
      });
      const tex = 'book_sleeve_' + side;
      save(tex, upper, A);
      layer('held_prop', tex, { armPose: 'book', grid: [15, 19] });
    }
    const socket = fox ? [i ? 562 : 334, 397] : [i ? 612 : 337, 544],
      elbow = fox ? [i ? 589 : 301, 550] : [i ? 648 : 302, 707];
    layer('bell_arm', key, {
      ...(fox ? { armPose: 'free' } : {}),
      side,
      grid: [20, 33],
      socket: A(...socket),
      elbow: A(...elbow),
      wristLockY: A(0, fox ? 756 : 799)[1],
      sleeveStartY: A(0, fox ? 526 : 630)[1],
      weldRange: fox ? [810, 620] : [1120, 919],
      shoulderSeamX: fox ? (i ? [1320, 1450] : [580, 450]) : [1610, 1670],
      shoulderSeamY: fox ? [625, 860] : [986, 1143],
      pendGain: 0.13,
      rotationGain: fox ? 0.72 : 0.51,
    });
  }
}
function tail(t) {
  const { front, A, save, layer } = t;
  const s = surface([538, 709, 403, 605]),
    c = s.c;
  const shape =
    'M618 805 Q647 776 692 787 Q744 803 815 850 Q838 862 859 859 L845 867 Q885 886 895 932 Q899 974 924 980 L907 976 Q935 1053 920 1143 Q918 1159 907 1175 L912 1154 Q909 1185 895 1228 L886 1200 Q862 1249 798 1263 Q726 1281 697 1313 L694 1256 L676 1270 L701 1223 L717 1184 L694 1195 Q729 1161 734 1139 L714 1150 Q755 1111 748 1084 Q739 1033 700 980 L696 968 Q653 921 620 854 Z';
  s.draw(front, shape);
  const under = surface(s.rect);
  // Fur flows from the root past the wrist. Offset a clean sample along the
  // same grain and dissolve it into the original fur before the white tip.
  under.c.drawImage(front, 748, 914, 119, 121, 591, 771, 207, 193);
  const pix = under.c.getImageData(0, 0, s.canvas.width, s.canvas.height).data;
  s.pixels((x, y, a, k) => {
    if (!a[k + 3]) return;
    const f = smooth(782, 742, x) * smooth(953, 892, y);
    const dim = 0.79 + 0.21 * smooth(785, 913, y);
    for (let j = 0; j < 3; j++) a[k + j] += f * (pix[k + j] * dim - a[k + j]);
  });
  clip(c, shape, () => {
    for (let i = 0; i < 17; i++)
      paint(
        c,
        'M' + (600 + i * 5) + ' 781 q' + (55 + i) + ' 55 ' + (80 + i) + ' 129',
        null,
        i % 3 === 2 ? '#6e597b22' : '#0e0d1919',
        1.5,
      );
  });
  save('tail', s, A);
  layer('brush_tail', 'tail', { grid: [32, 49], root: A(557, 738) });
}
function collar(t) {
  const { fox, B, sheets, save, layer, by } = t;
  const s = surface([190, fox ? 678 : 706, 830, fox ? 560 : 612]);
  const d = fox
    ? 'M501 704 Q618 667 738 704 L728 755 L779 791 L766 884 L753 973 L683 1020 L772 1128 L705 1214 L516 1192 L343 1138 L407 1024 L453 966 L435 817 L497 777 Z'
    : 'M485 738 L529 717 H662 L712 735 L701 794 L769 828 L808 1024 L784 1203 L723 1275 H437 L357 1181 L382 833 L497 788 Z';
  s.draw(sheets[2], d);
  // Suppress only the interior of the collar opening where the neck moves.
  s.pixels((x, y, a, i) => {
    const side = Math.abs(x - (fox ? 612 : 588));
    if (side > 112) a[i + 3] *= 1 - smooth(112, 180, side) * (1 - smooth(fox ? 753 : 778, fox ? 847 : 877, y));
    a[i + 3] *=
      smooth(fox ? 678 : 706, fox ? 710 : 743, y) *
      smooth(fox ? 1195 : 1270, fox ? 1120 : 1156, y) *
      smooth(fox ? 230 : 210, fox ? 172 : 156, Math.abs(x - (fox ? 612 : 588)));
  });
  save('bodice_collar_overlay', s);
  layer('torso_overlay', 'bodice_collar_overlay', { grid: [24, 22], centerX: 960 });
  const neck = surface([463, 552, 280, 255], 1.5),
    c = neck.c;
  paint(
    c,
    fox
      ? 'M545 580 L697 580 L683 724 Q654 698 636 729 L637 743 Q603 740 590 730 Q588 707 559 721 Z'
      : 'M517 570 H678 L666 750 Q638 745 628 771 L616 768 L621 779 L573 779 Q547 741 524 759 Z',
    ramp(
      c,
      570,
      by - 85,
      590,
      by + 56,
      fox ? ['#9c554c', '#e09690', '#f2c5c3'] : ['#ac6d66', '#d49b91', '#f3d1ca'],
    ),
    '#825955',
    1.8,
  );
  save('neck', neck);
  layer('neck', 'neck', { chin: B(0, by)[1], anchor: B(0, by + 31)[1], grid: [14, 18] });
}
module.exports = { back, torso, arms, tail, collar };
