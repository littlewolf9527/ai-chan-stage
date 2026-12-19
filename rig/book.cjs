// The separate full-length illustration shows the bent arms and Z book
// which are absent from A01. Keep the grip and cover in the same plane.
const { loadImage } = require('@napi-rs/canvas');
const path = require('node:path');
const { surface } = require('./plates.cjs');

module.exports = async function book(t) {
  const source = await loadImage(path.join(__dirname, '../raw_sources/glm/original.png'));
  const { A, save, layer } = t;
  const placement = (x, y) => A(443 + (x - 585) * 0.804, 320 + (y - 368) * 0.823);
  const rest = surface([348, 353, 257, 359]);
  rest.draw(
    source,
    'M497 455 L538 405 L559 371 Q572 367 589 370 L596 379 Q591 386 579 378 L564 379 L558 392 L576 389 L582 399 L588 392 L590 398 L583 410 L581 424 L575 422 L575 430 L569 426 L566 441 L562 435 L554 445 L540 462 L550 469 L543 504 L515 536 L457 527 L420 648 L401 672 L390 693 Q368 653 375 633 L360 598 L373 591 L372 567 L399 562 L405 550 L441 507 L444 474 L468 468 L487 432 Q500 431 510 436 Z',
  );
  save('book_rest', rest, placement);
  layer('held_prop', 'book_rest', { armPose: 'book', grid: [23, 35], followChin: true });
  const volume = surface([377, 510, 432, 323]);
  volume.draw(
    source,
    'M457 526 Q462 524 481 526 L606 559 Q609 561 608 565 L582 679 L652 688 L665 676 L669 651 Q672 631 681 617 Q698 612 726 623 L780 645 L758 706 L748 760 Q739 798 660 818 L556 806 L523 795 L392 753 L401 704 Q394 703 398 698 L406 695 Q395 688 404 680 L409 680 Q398 665 408 662 Q404 647 415 653 L425 655 Z',
  );
  // Register the wide cuff to A01 at the elbow. Keep the cover, clasp
  // and fingers at their original scale.
  const sleeve = surface([377, 510, 469, 323]);
  sleeve.c.drawImage(volume.canvas, 0, 0, 235, 323, 377, 510, 235, 323);
  sleeve.c.drawImage(volume.canvas, 235, 0, 197, 323, 612, 510, 234, 323);
  save('book_grip', sleeve, placement);
  layer('held_prop', 'book_grip', { armPose: 'book', grid: [31, 24] });
};
