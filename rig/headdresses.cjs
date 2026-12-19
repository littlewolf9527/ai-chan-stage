const { surface, paint, ramp, clip, smooth } = require('./plates.cjs');
function nape(t) {
  const { fox, save, layer, sheets } = t;

  const h = surface([145, 320, 930, 575]),
    c = h.c;
  // Draw a continuous curtain using the unoccluded sections beside the jaw.
  // Sample across the strands, never through the cheeks or the collar.
  const src = surface([0, 0, 1200, 900]);
  src.draw(sheets[2]);
  const pixels = src.c.getImageData(0, 0, 1200, 900).data;
  const centre = fox ? 612 : 588;
  h.pixels((x, y, a, i) => {
    const dx = x - centre,
      edge = Math.abs(dx);
    const w = (fox ? 236 : 258) + 0.23 * (y - 350);
    const u = dx - 0.15 * y * Math.tanh(dx / 166);
    const px = (fox ? 476 : 451) + 14 * Math.sin(u / 41) + 8 * Math.sin(u / 17) + 3 * Math.sin(u / 9);
    const v = fox ? 675 : 697;
    const k = 4 * (Math.floor(px) + 1200 * v);
    const t = smooth(60, 214, edge);
    const base = fox ? [39, 41, 65] : [177, 176, 211];
    for (let j = 0; j < 3; j++) {
      const value = pixels[k + j] + (pixels[k + j + 4] - pixels[k + j]) * (px - Math.floor(px));
      a[i + j] = base[j] + (value - base[j]) * (0.4 + 0.35 * t) + 2 * Math.cos(u / 4);
    }
    a[i + 3] = 255 * smooth(w + 10, w - 37, edge) * smooth(320, 516, y) * smooth(877, 730, y);
  });
  const sides = surface(h.rect);
  sides.draw(
    t.portrait,
    fox
      ? 'M158 448 H374 Q386 621 512 668 L467 692 L485 776 L228 852 L102 850 Z M788 547 Q842 655 901 633 L943 536 L1056 814 L731 810 Z'
      : 'M153 435 H354 L418 588 L435 654 Q476 675 493 689 L470 770 L388 808 L118 780 Z M743 680 L798 514 L865 668 L960 658 L1045 805 L773 829 L707 715 Z',
  );
  sides.pixels(
    (x, y, a, i) =>
      (a[i + 3] *=
        smooth(514, 669, y) *
        smooth(804, 741, y) *
        smooth(437, 340, Math.abs(x - centre)) *
        smooth(150, 245, Math.abs(x - centre))),
  );
  if (fox) {
    // Make the back of the ribbon opaque through the whole range of sway.
    // Omit the two tassels here because they already move with their bells.
    sides.pixels((x, y, a, i) => {
      // Avoid sampling the white background trapped in the black temple locks.
      if (x < 406) a[i + 3] *= smooth(180, 100, a[i]);
      if (x > 765 && x < 926 && y < 746) a[i + 3] *= smooth(133, 64, a[i]) * smooth(623, 660, y);
    });
    const fall = surface(h.rect);
    const d = 'M792 538 Q788 686 758 821 L1003 829 Q953 627 923 551 Z';
    paint(
      fall.c,
      d,
      ramp(fall.c, 802, 636, 960, 603, ['#1f2032', '#161729', '#10111d', '#202032', '#191923', '#292633']),
    );
    for (let x = 803; x < 929; x += 13) paint(fall.c, 'M' + x + ' 554 q2 124 45 274', null, '#6d76923a', 1.8);
    fall.pixels((x, y, a, i) => (a[i + 3] *= smooth(546, 609, y) * smooth(821, 739, y)));
    c.drawImage(fall.canvas, 145, 320);
  }
  c.drawImage(sides.canvas, 145, 320);
  if (!fox) {
    // Continue the long pale lock behind the note and merge it below the
    // shoulder. Its outside contour must stay opaque when the head tips.
    const lock = surface([765, 454, 314, 425]),
      p = lock.c;
    const d = 'M814 509 Q859 637 799 780 L878 871 L1032 843 Q950 721 957 632 L943 503 Z';
    paint(
      p,
      d,
      ramp(p, 799, 655, 960, 642, ['#aea8c9', '#e1daed', '#bcbbdf', '#eaecfc', '#d0cef1', '#f2ebf3']),
      '#8e86b0',
      1.6,
    );
    for (const x of [824, 859, 873, 908, 935, 942])
      paint(p, 'M' + x + ' 579 q-8 125 45 223', null, '#908db76a', 1.7);
    const ends = surface(lock.rect);
    ends.draw(t.portrait, d);
    ends.pixels((x, y, a, i) => (a[i + 3] *= smooth(662, 701, y)));
    p.drawImage(ends.canvas, 765, 454);
    lock.pixels((x, y, a, i) => (a[i + 3] *= smooth(500, 605, y) * smooth(828, 728, y)));
    c.drawImage(lock.canvas, 765, 454);
  }
  save('nape', h);
  layer('back_curtain', 'nape', {
    headZ: 0.05,
    bodyZ: 0,
    crownRange: [0.12, 0.91],
    waveStart: 0.76,
    ampX: 3,
    ampY: 1,
    rippleX: 1,
    rippleY: 1,
    yawLag: 0,
  });
}
function ears(t) {
  if (!t.fox) return;
  for (const [i, path] of [
    'M0 0 H421 L326 314 L270 400 L234 403 L0 420 Z',
    'M765 0 H1225 V399 L957 385 L867 351 L823 260 Z',
  ].entries()) {
    const s = surface([i ? 775 : 0, 36, 450, 386], 1.25);
    s.draw(t.portrait, path);
    // Continue the dark cartilage behind the hairband so it can droop.
    paint(s.c, i ? 'M813 176 L893 235 L914 287 L827 256 Z' : 'M389 159 L326 202 L276 276 L360 241Z', '#211e28');
    const tex = 'ear_' + (i ? 'L' : 'R');
    t.save(tex, s);
    t.layer('soft_ear', tex, {
      sign: i ? 1 : -1,
      pivot: t.B(i ? 868 : 321, 228),
      span: 175,
      rootIn: -8,
      rootOut: 86,
      flatGain: 0.56,
      twitchGain: 1.22,
      depthZ: 0.02,
      grid: [25, 17],
    });
  }
}
function locks(t) {
  const { fox, portrait, save, layer } = t;
  const locks = fox
    ? [
        'M352 520 Q357 708 320 838 Q303 962 320 1043 Q277 1171 270 1283 H372 L454 549 Z',
        'M739 548 Q766 684 768 804 L815 1279 H877 Q863 1055 800 797 L789 515 Z',
      ]
    : [
        'M337 496 Q353 702 285 964 Q247 1038 216 1142 C273 1001 407 966 458 837 Q435 780 400 599 Z',
        'M754 540 Q754 732 721 831 Q744 1046 877 1110 C825 1060 793 916 824 730 L832 487Z',
      ];
  for (const [i, path] of locks.entries()) {
    const s = surface([i ? 700 : 205, 480, i ? 225 : 280, fox ? 800 : 680], 1.25);
    s.draw(portrait, path);
    s.pixels((x, y, a, k) => {
      a[k + 3] *= smooth(fox ? 1145 : 1040, fox ? 911 : 880, y) * smooth(550, 636, y);
      if (fox) a[k + 3] *= smooth(156, 90, a[k]);
      else a[k + 3] *= smooth(7, 33, a[k + 2] - a[k]);
    });
    const tex = 'hair_side_' + (i ? 'L' : 'R');
    save(tex, s);
    layer('sidelock_pendulum', tex, {
      chain: i ? 'hairSideR' : 'hairSideL',
      headZ: 0.32,
      bodyZ: 0.21,
      headFollowRange: [0.08, 0.54],
      ampX: 12,
      ampY: 7,
      liftFactor: 1.4,
      rippleAmp: 1.8,
      grid: [16, 34],
    });
  }
}
function crown(t) {
  const { fox, portrait, save, layer, B } = t;
  const h = surface(fox ? [201, 32, 837, 652] : [155, 32, 914, 673], 1.25),
    c = h.c;
  const d = fox
    ? 'M404 44 H774 L834 150 L844 206 L882 236 L903 342 L942 373 L1021 575 L977 656 L826 635 L791 552 Q764 588 731 624 Q756 592 754 544 Q730 594 703 598 Q730 589 738 547 Q726 561 708 568 Q752 547 744 456 Q672 401 624 323 L630 447 L638 485 L624 457 L621 493 L541 502 L528 478 L531 487 Q505 440 495 367 Q473 427 480 490 L471 468 L470 443 L462 479 L463 491 L443 498 L439 440 L435 486 L438 512 Q448 580 497 599 Q463 596 449 573 L475 630 L423 596 Q435 637 465 655 Q381 637 328 540 Q279 626 269 666 L205 533 L277 367 L313 296 L330 248 L345 170 Z'
    : 'M165 320 L224 38 L590 32 H1036 L1058 548 L986 583 L947 671 L874 680 L804 641 L791 615 Q751 690 706 686 Q728 679 754 644 Q737 661 696 659 Q733 652 750 614 Q711 636 677 618 Q729 636 753 554 Q722 596 683 584 Q741 583 749 501 L745 478 Q678 435 632 324 Q640 409 628 494 L617 479 Q614 496 631 512 L614 506 L594 516 L609 524 Q590 526 577 513 L564 519 L553 510 L561 526 Q521 521 511 484 L505 491 L495 453 L506 493 Q480 446 484 341 Q448 425 450 463 L447 495 Q435 469 442 423 L406 515 L424 553 Q442 588 478 599 Q445 602 414 558 Q441 634 480 620 Q459 635 426 613 Q448 651 472 657 Q402 653 366 586 Q356 647 375 690 L291 604 L195 636 Z';
  h.draw(portrait, d);
  // Preserve the interleaved fine locks by removing the warm pixels of
  // forehead between them. Do not key the white part of the hair ornament.
  h.pixels((x, y, a, k) => {
    if (!a[k + 3]) return;
    if (fox && x > 418 && x < 745 && y > 326 && y < 641 && !(x > 699 && y > 434)) {
      const warmth = a[k] - a[k + 2];
      a[k + 3] *= smooth(223, 164, a[k]) * smooth(37, 16, warmth);
      if (x < 529 && x > 440 && y >= 484) a[k + 3] *= smooth(494, 482, y);

      if (y > 480 && y < 511 && x > 518 && x < 655) a[k + 3] *= smooth(494, 480, y);
    }
    // Keep the nearly neutral highlights on Kimi's platinum fringe.
    if (!fox && x > 392 && x < 761 && y > 335 && y < 667) {
      const warmth = a[k] - a[k + 2];
      a[k + 3] *= smooth(17, 6, warmth);
      if (y > 490 && x > 508 && x < 640) a[k + 3] *= smooth(529, 501, y);
      if ((x < 455 && y > 493 && y < 543) || (x > 711 && y > 452 && y < 503))
        a[k + 3] *= smooth(95, 153, a[k + 2]);
    }
  });
  if (fox) {
    // Trace the lock against the actual cheek contour. Slide the texture
    // slightly inwards along the lock so the open lash cannot be baked in.
    clip(
      c,
      'M744 442 Q751 545 708 568 Q727 561 739 543 Q733 585 703 598 Q732 591 753 544 Q754 592 731 624 Q779 594 783 482 L781 440 Z',
      () => {
        c.drawImage(portrait, 762, 440, 38, 186, 701, 440, 82, 186);
      },
    );
    // Continue the ribbon behind the two independent metal bells.
    paint(
      c,
      'M833 367 Q831 461 827 520 C765 531 753 643 832 652 Q927 672 941 634 Q915 630 923 607 C974 550 915 519 891 514 L868 353 L853 360 L878 528 L840 551 L843 360 Z',
      ramp(c, 790, 505, 936, 499, ['#201e2c', '#0e1019', '#222940', '#10121e', '#212330']),
    );
    for (const x of [803, 826, 842, 851, 868, 888, 907])
      paint(c, 'M' + x + ' 538 l-10 138', null, '#59709b45', 2);
  } else {
    paint(
      c,
      'M900 436 Q896 482 905 524 L910 544 L883 561 L884 591 L951 571 L937 523 L930 520 L919 430 Z',
      ramp(c, 886, 500, 938, 494, ['#282548', '#373259', '#221d35']),
    );
    paint(
      c,
      'M884 591 L949 571 Q968 652 947 673 L893 692 L859 648 L868 604 Z',
      ramp(c, 870, 613, 942, 602, ['#aaa6d1', '#e1ddf0', '#f5f1f8', '#cac6e3']),
    );
    paint(
      c,
      'M881 611 Q926 591 956 574 L944 552 L879 586 Z',
      ramp(c, 888, 568, 948, 563, ['#242244', '#36325b', '#3d3a63']),
    );
  }
  // Fade each lock into the next layer following the direction of growth.
  h.pixels((x, y, a, i) => {
    if (!fox && x > 802 && y > 605) a[i + 3] *= smooth(678, 612, y);
    if (x < (fox ? 357 : 334) || x > (fox ? 787 : 854)) a[i + 3] *= smooth(fox ? 672 : 684, fox ? 541 : 595, y);
    if (!fox && x > 949 && y > 208 && y < 320) a[i + 3] *= smooth(1026, 961, x);
  });
  save('hair_front', h);
  layer('front_bangs', 'hair_front', {
    grid: [49, 42],
    weldLeftU: 0.23,
    weldSpanU: 0.54,
    tipRangeV: [0.39, 0.8],
    depthZ: 0.38,
    ampX: 11,
    ampY: 5,
    softShadow: fox ? 0.105 : 0.078,
  });
  if (fox) {
    for (let [i, d] of [
      'M832 360 L841 362 L836 526 Q847 538 837 545 C896 549 889 642 830 639 Q807 636 797 620 Q781 597 791 576 Q796 556 826 546 Q820 532 831 528 Z M858 625 L865 635 L870 726 L857 721 L850 736 L848 656 Z M808 632 L819 638 L805 722 L799 670 Z',
      'M851 358 L863 357 L888 518 Q902 521 896 535 C956 535 958 621 902 626 L895 630 L866 620 Q904 564 859 547 L880 534 L879 522 Z M893 619 L901 627 L915 702 L902 717 L895 675 Z',
    ].entries()) {
      const s = surface([i ? 850 : 769, 350, 149, 403], 1.25);
      s.draw(portrait, d);
      const tex = 'bell_' + (i ? 'L' : 'R');
      save(tex, s);
      layer('dangling_charm', tex, {
        pivot: B(i ? 862 : 835, 370),
        spring: i ? 'charmR' : 'charmL',
        swingGain: i ? 0.62 : 0.55,
        depthZ: 0.29,
        grid: [14, 20],
        rollGain: -0.69,
      });
    }
  } else {
    const s = surface([854, 432, 132, 245], 1.5);
    s.draw(
      portrait,
      'M896 431 L924 430 L930 532 L935 530 L947 611 C948 632 916 639 915 613 Q914 596 935 598 L930 563 L898 585 L907 636 C911 658 874 672 872 646 Q874 625 896 627 L887 567 L911 546 Z',
    );
    s.pixels((x, y, a, i) => {
      if (y < 541) a[i + 3] *= smooth(63, 111, a[i]);
    });
    save('music_note', s);
    layer('dangling_charm', 'music_note', {
      pivot: B(909, 441),
      spring: 'charmR',
      swingGain: 1.4,
      depthZ: 0.29,
      grid: [14, 19],
      rollGain: -0.69,
    });
  }
}
module.exports = { ears, nape, locks, crown };
