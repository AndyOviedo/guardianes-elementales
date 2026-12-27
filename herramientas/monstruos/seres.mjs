// Cada ser recibe t (0 a 1, un ciclo de marcha) y ko (derrotado). Lienzo de 200 x 200, pies en y = 184, mirando a la derecha.
import { INK, ball, eye, flat, g, glow, limb, line, move, oval, shape, sin, turn } from './dibujo.mjs';
const shadow = (r = 52) => oval(100, 186, r, 9, '#0b0814', 'opacity=".32"');
const n = (v) => Math.round(v * 10) / 10;

function slimeBody(t, pal, core, top = 62, wide = 66) {
  const q = sin(t), up = Math.max(0, q) * 9, s = 1 + 0.09 * -q, h = 1 + 0.11 * q;
  const d = `M${100 - wide} 160C${100 - wide - 4} 118 ${100 - wide * .55} ${top} 100 ${top}C${100 + wide * .55} ${top} ${100 + wide + 4} 118 ${100 + wide} 160C${100 + wide + 2} 182 ${100 + wide * .6} 185 100 185C${100 - wide * .6} 185 ${100 - wide - 2} 182 ${100 - wide} 160Z`;
  const body = shape(d, pal, { dx: -7, dy: -13, lit: 2.6, inside: core });
  return (inner) => shadow(wide * .9 - up * 1.4) + g(`translate(100 ${185 - up}) scale(${n(s * 100) / 100} ${n(h * 100) / 100}) translate(-100 -185)`, body, inner);
}

export const seres = {
  limo(t, ko) {
    const pal = ['#3fb6f2', '#1d6fd0', '#8fe3ff'];
    const core = oval(74, 150, 9, 7, '#8fe3ff', 'opacity=".7"') + oval(140, 158, 6, 5, '#8fe3ff', 'opacity=".6"') + oval(126, 172, 40, 9, '#7fe0ff', 'opacity=".45"');
    return slimeBody(t, pal, core)(
      shape('M88 66C84 48 92 38 106 34C102 46 112 52 114 66Z', pal, { dx: -4, dy: -4 })
      + flat('M62 102C64 90 74 80 84 78C76 86 72 94 70 106Z', '#fff', 'opacity=".9"') + oval(64, 116, 4, 6, '#fff', 'opacity=".9"')
      + eye(92, 124, 13, '#0f3f9c', { brow: ko ? 0 : .35, shut: ko }) + eye(130, 124, 12, '#0f3f9c', { brow: ko ? 0 : .35, side: -1, shut: ko })
      + (ko ? line('M102 154Q112 146 122 154', INK, 4.5) : shape('M100 146Q112 152 124 146Q122 162 112 162Q102 162 100 146Z', ['#b0304c', '#7a1434'], { w: 4 }) + flat('M104 148L108 156L111 149ZM114 149L117 156L121 147.500Z', '#fff'))
      + oval(80, 142, 8, 4.500, '#ff8fb0', 'opacity=".6"') + oval(144, 142, 7, 4.500, '#ff8fb0', 'opacity=".6"'));
  },
  murcielago(t, ko) {
    const f = ko ? 32 : sin(t) * 34, y = ko ? 24 : -sin(t, .1) * 8, fur = ['#7a45b8', '#4a2380', '#a877e0'], skin = ['#c0407c', '#7d1f58', '#ea7aa4'];
    const wing = (x, s) => g(`translate(${x} 104) scale(${s} 1) rotate(${-f})`,
      shape('M0 -6C18 -40 48 -52 82 -46C76 -34 78 -22 86 -10C72 -12 62 -6 58 8C48 0 36 2 30 16C22 8 10 10 0 16Z', skin, { dx: -5, dy: -8, lit: 0 }), line('M2 -2C22 -34 48 -46 80 -44M20 -26L30 14M38 -38L57 6', INK, 4.500), line('M2 -2C22 -34 48 -46 80 -44', '#7a45b8', 4));
    return oval(100, 186, 30, 6, '#0b0814', 'opacity=".25"') + move(0, y, wing(76, -1), wing(126, 1),
      shape('M72 72L60 30L92 58Z', fur, { dx: -4, dy: -4 }), shape('M128 72L142 30L110 58Z', fur, { dx: -4, dy: -4 }), flat('M71 60L66 42L82 57ZM130 60L136 42L119 57Z', '#ea7aa4'),
      shape('M100 50C132 50 146 74 145 100C144 128 126 146 100 146C74 146 57 128 56 100C55 74 70 50 100 50Z', fur, { dx: -8, dy: -10 }),
      flat('M80 122C88 130 112 130 122 122C120 138 112 143 101 143C90 143 82 138 80 122Z', '#d9c0f4'),
      line('M88 52L94 62L100 50L106 62L113 52', INK, 3.500),
      eye(86, 94, 15, '#ff2f55', { brow: ko ? 0 : .5, shut: ko, white: '#ffe9b0' }), eye(124, 94, 14, '#ff2f55', { brow: ko ? 0 : .5, side: -1, shut: ko, white: '#ffe9b0' }),
      line('M94 117Q106 124 118 116', INK, 4.500), flat('M97 119L101 131L105 121ZM109 121L113 130L116 118Z', '#fff', `stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"`),
      limb('M88 146L86 156', 5, fur), limb('M112 146L114 156', 5, fur));
  },
  esqueleto(t, ko) {
    const bone = ['#f1e8d2', '#b9a98f', '#fffdf4'], a = ko ? 0 : sin(t) * 20, b = Math.abs(sin(t)) * 4, cloth = ['#a3283c', '#5f1230', '#d9506a'];
    const leg = (x, r) => turn(r, x, 146, limb(`M${x} 146L${x} 162`, 8, bone), limb(`M${x} 164L${x} 178`, 8, bone), shape(`M${x - 9} 184C${x - 9} 175 ${x + 2} 174 ${x + 8} 176C${x + 16} 178 ${x + 16} 184 ${x + 14} 184Z`, bone, { dx: -2, dy: -3, w: 4 }));
    const sword = turn(ko ? 60 : 18 + a * .7, 140, 134, shape('M135 128L135 60L142 44L149 60L149 128Z', ['#c3cfe0', '#7788a6', '#f2f7ff'], { dx: -5, dy: 0, lit: 0 }), flat('M135 92L141 96L135 101ZM149 72L144 76L149 80Z', INK), shape('M124 126H160V136H124Z', ['#a8742e', '#6a4216'], { dx: -2, dy: -4 }), limb('M142 138L142 150', 7, ['#6a4216', '#40260e']));
    return shadow(40) + leg(88, -a) + leg(112, a) + move(0, -b,
      turn(-a * .8, 72, 112, limb('M74 112L62 128', 8, bone), limb('M61 130L70 144', 7, bone)),
      shape('M80 104C90 98 112 98 122 104C126 120 122 134 116 142H86C80 134 76 120 80 104Z', ['#4b3a5e', '#2b1f3c'], { dx: -4, dy: -5 }), line('M82 112Q101 120 120 112M83 122Q101 130 119 122M87 132Q101 138 115 132', INK, 11), line('M82 112Q101 120 120 112M83 122Q101 130 119 122M87 132Q101 138 115 132', '#f1e8d2', 6),
      turn(a * .5, 126, 112, limb('M126 110L140 124', 8, bone), limb('M140 126L141 138', 7, bone)), sword,
      shape('M72 98C88 108 114 108 130 98L132 110C114 120 88 120 70 110Z', cloth, { dx: -3, dy: -5 }), shape(`M74 106L${n(48 - a * .3)} ${n(118 + b)}L${n(56 - a * .3)} ${n(130 + b)}L84 114Z`, cloth, { dx: -3, dy: -5 }),
      shape('M100 22C136 22 152 46 150 70C149 84 141 90 136 92L134 104C124 110 92 110 80 104L76 94C62 90 54 78 54 64C54 40 70 22 100 22Z', bone, { dx: -9, dy: -10 }),
      flat('M66 62C68 50 84 48 92 58C96 68 90 80 80 80C70 80 65 72 66 62ZM112 58C120 48 138 50 141 62C142 74 136 81 127 80C116 80 108 68 112 58Z', INK),
      ko ? '' : glow(82, 66, 17, '#4ff0ff') + glow(127, 66, 17, '#4ff0ff') + oval(83, 66, 5.500, 7, '#d8fdff') + oval(128, 66, 5.500, 7, '#d8fdff'),
      flat('M98 82L104 74L110 82L104 86Z', INK), line('M84 96H132M92 91V101M101 92V102M110 92V102M119 92V102', INK, 3.500), line('M116 26L110 38L118 44L112 54', INK, 3.500));
  },
  lobo(t, ko) {
    const fur = ['#58608f', '#2f3358', '#8f9ac8'], mane = ['#3a3566', '#1f1b3e', '#5e58a0'], pale = ['#c9cfec', '#8f97c4', '#fff'], r = ko ? 0 : 1, b = -Math.abs(sin(t)) * 6 * r;
    const leg = (x, p, back) => { const a = sin(t, p) * 32 * r, pal = back ? ['#2f3358', '#1f2140'] : fur; return turn(a, x, 138, limb(`M${x} 134L${x + 3} 154`, 13, pal), limb(`M${x + 3} 156L${x - 2} 174`, 9, pal), shape(`M${x - 9} 183C${x - 9} 173 ${x + 4} 171 ${x + 10} 175C${x + 16} 178 ${x + 14} 183 ${x + 12} 183Z`, back ? pal : pale, { dx: -2, dy: -3, w: 4 })); };
    return shadow(62) + move(0, b, leg(66, .5, 1), leg(128, .1, 1),
      turn(sin(t, .2) * 9, 50, 116, shape('M54 124C32 122 12 104 10 76C22 82 26 78 28 70C40 78 60 92 66 110Z', fur, { dx: -5, dy: -8 }), flat('M12 80C18 98 30 110 44 114C32 102 24 92 20 82Z', '#c9cfec')),
      shape('M44 120C44 98 72 92 100 94C126 92 146 102 146 124C146 142 128 150 108 146C92 150 76 154 62 150C50 146 44 136 44 120Z', fur, { dx: -6, dy: -12 }), flat('M70 148C86 140 112 140 126 144C118 148 110 147 106 146C94 150 80 153 70 148Z', '#c9cfec'),
      leg(58, 0, 0), leg(120, .6, 0),
      shape('M96 128L86 116L94 110L82 96L96 94L88 76L106 80L106 62L122 72L146 100L138 132L126 144L120 132L110 142L108 130Z', mane, { dx: -5, dy: -8 }),
      turn(ko ? 24 : sin(t, .3) * 4, 128, 96,
        shape('M116 66L112 28L136 54Z', fur, { dx: -4, dy: -4 }), shape('M136 58L146 26L156 62Z', fur, { dx: -3, dy: -4 }), flat('M119 58L117 40L129 54Z', '#e08aa8'),
        shape('M112 84C112 62 128 52 144 54C158 55 164 66 168 76L190 88C194 94 190 102 184 104L160 112C142 120 112 112 112 84Z', fur, { dx: -6, dy: -9 }),
        flat('M150 92L189 90C192 96 188 102 183 103L160 111C148 116 136 114 130 110C140 108 146 102 150 92Z', '#c9cfec'), oval(186, 90, 7, 5.500, INK), oval(184, 88, 2, 1.500, '#fff'),
        line('M184 104C174 108 164 106 156 110', INK, 4), flat('M176 105L172 115L168 107ZM166 107L162 115L159 109Z', '#fff', `stroke="${INK}" stroke-width="2"`),
        ko ? eye(148, 78, 8, '#fff', { shut: true }) : glow(149, 78, 20, '#ff3048') + flat('M136 70L160 78C158 86 146 88 140 82Z', '#ffd84a', `stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"`) + oval(150, 79, 3, 5, '#c0102c'), line('M132 64L162 76', INK, 5)));
  },
  golem(t, ko) {
    const rock = ['#8d8798', '#565066', '#bdb8c6'], dark = ['#6f697c', '#443f54', '#9c96a8'], a = ko ? 0 : sin(t), b = Math.abs(a) * 5, lit = ko ? '#5a4a44' : '#ff9a2e', moss = '#6fae4a';
    const arm = (x, s, k) => turn(a * 13 * k, x, 84, shape(`M${x - 15} 82C${x - 17} 66 ${x + 15} 64 ${x + 17} 82L${x + 13} 116L${x - 12} 116Z`, dark, { dx: -5, dy: -6 }), shape(`M${x - 22 + s * 3} 122L${x - 14 + s * 3} 108L${x + 14 + s * 3} 108L${x + 23 + s * 3} 124L${x + 18 + s * 3} 154L${x - 14 + s * 3} 156Z`, rock, { dx: -7, dy: -8 }), line(`M${x - 6 + s * 3} 154V142M${x + 6 + s * 3} 154V142`, INK, 4), line(`M${x - 8} 122L${x + 2} 130L${x + 12} 122`, lit, 4));
    const leg = (x, k) => move(0, -Math.max(0, a * k) * 9, shape(`M${x - 17} 150H${x + 17}L${x + 20} 184H${x - 20}Z`, dark, { dx: -5, dy: -7 }));
    return shadow(66) + leg(78, 1) + leg(122, -1) + move(0, -b, arm(36, -1, 1),
      shape('M50 74L74 50L124 48L152 72L156 116L136 156L66 158L46 122Z', rock, { dx: -10, dy: -12, lit: 2.700 }),
      line('M62 92L74 104L68 122M140 128L128 138M134 74L142 88', INK, 4),
      (ko ? '' : glow(102, 116, 34, '#ff8a1e')) + flat('M102 96L118 116L102 138L86 116Z', lit, `stroke="${INK}" stroke-width="5" stroke-linejoin="round"`) + (ko ? '' : flat('M102 104L111 116L102 128L93 116Z', '#fff0b8')),
      flat('M50 74L74 50L96 49C92 60 84 56 80 64C74 72 68 66 62 76C58 82 52 80 50 74Z', moss, `stroke="${INK}" stroke-width="4" stroke-linejoin="round"`),
      shape('M76 52C74 30 88 18 106 18C126 18 138 32 134 54L122 66H88Z', rock, { dx: -7, dy: -8 }), flat('M82 24C92 14 112 14 122 22C114 28 108 24 100 30C94 34 86 32 82 24Z', moss, `stroke="${INK}" stroke-width="4" stroke-linejoin="round"`),
      flat('M84 40H128L124 54H90Z', INK), ko ? eye(98, 47, 5, '', { shut: true }) + '' : glow(98, 47, 14, '#ffb03a') + glow(118, 47, 14, '#ffb03a') + oval(98, 47, 5, 4.500, '#fff2b0') + oval(118, 47, 5, 4.500, '#fff2b0'), arm(164, 1, -1));
  },
  rey_limo(t, ko) {
    const pal = ['#2fc48d', '#0f7a6a', '#90f5c8'], gold = ['#ffc93a', '#c27a12', '#fff2a8'];
    const core = oval(60, 156, 12, 9, '#90f5c8', 'opacity=".7"') + oval(152, 150, 8, 7, '#90f5c8', 'opacity=".6"') + oval(120, 176, 62, 12, '#7df0c0', 'opacity=".45"') + oval(150, 108, 6, 6, '#c8ffe6', 'opacity=".8"');
    return slimeBody(t, pal, core, 60, 84)(
      flat('M46 106C48 90 60 78 72 74C62 84 58 94 56 110Z', '#fff', 'opacity=".9"') + oval(50, 122, 5, 7, '#fff', 'opacity=".9"')
      + turn(ko ? 24 : sin(t, .1) * 4, 104, 66, shape('M64 74L56 22L82 44L104 10L126 44L152 22L144 74C124 82 84 82 64 74Z', gold, { dx: -6, dy: -7 }), shape('M62 66C84 76 124 76 146 66L144 80C124 90 84 90 64 80Z', gold, { dx: -3, dy: -4 }),
        shape(ball(104, 77, 8, 7), ['#ff3d5e', '#a8123a', '#ffb0bc'], { dx: -2, dy: -2, w: 3.500 }), oval(82, 75, 4, 4, '#4fd0ff', `stroke="${INK}" stroke-width="3"`), oval(126, 75, 4, 4, '#4fd0ff', `stroke="${INK}" stroke-width="3"`), ...[[56, 20], [104, 8], [152, 20]].map(([x, y]) => shape(ball(x, y, 7), ['#ff3d5e', '#a8123a', '#ffb0bc'], { dx: -2, dy: -2, w: 3.500 })))
      + eye(84, 116, 17, '#7a1fd0', { brow: ko ? 0 : .55, shut: ko, white: '#fff6c8' }) + eye(134, 116, 16, '#7a1fd0', { brow: ko ? 0 : .55, side: -1, shut: ko, white: '#fff6c8' })
      + (ko ? line('M92 154Q110 142 128 154', INK, 5) : shape('M74 142Q108 154 144 140Q140 172 110 173Q80 172 74 142Z', ['#8e1f4a', '#560c30'], { w: 5 }) + flat('M80 145L87 159L94 148ZM124 148L131 158L138 143Z', '#fff', `stroke="${INK}" stroke-width="2.500"`) + oval(110, 167, 16, 7, '#ff6a8e')));
  },
  vampiro_anciano(t, ko) {
    const y = ko ? 8 : sin(t) * 5 - 4, w = ko ? 0 : sin(t, .25) * 6, cape = ['#33203f', '#190d24', '#59386c'], red = ['#c01f3c', '#6e0c2a', '#f0607a'], skin = ['#e9dbe6', '#b39ab8', '#fffafd'], hair = ['#dfe3f2', '#9aa2c4', '#ffffff'], suit = ['#4a2f5c', '#2a1838', '#6e4a86'];
    const bat = (x, by, s) => g(`translate(${x} ${by}) scale(${s})`, flat('M0 0C-6 -8 -18 -8 -26 -2C-20 0 -18 4 -18 8C-12 4 -8 6 -4 10L0 6L4 10C8 6 12 4 18 8C18 4 20 0 26 -2C18 -8 6 -8 0 0Z', '#3a1450', `stroke="${INK}" stroke-width="3"`), oval(-3, 1, 1.500, 1.500, '#ff4058'), oval(3, 1, 1.500, 1.500, '#ff4058'));
    return shadow(48) + (ko ? '' : bat(24, 52 - w * 2, .8) + bat(180, 74 + w * 2, .7)) + move(0, y,
      shape(`M100 74C64 78 44 108 ${n(34 - w)} 176L${n(52 - w)} 166L62 182L78 168L100 182L122 168L138 182L${n(148 + w)} 166L${n(166 + w)} 176C156 108 136 78 100 74Z`, cape, { dx: -7, dy: -9 }),
      flat(`M80 96C70 120 66 146 64 170L78 162L100 174L122 162L136 170C134 146 130 120 120 96Z`, '#8e1534'),
      shape('M80 98C90 92 110 92 120 98L126 150C112 158 88 158 74 150Z', suit, { dx: -5, dy: -6 }), shape('M92 96L100 110L108 96L112 118L100 128L88 118Z', ['#f4eef6', '#c4b4cc'], { dx: -2, dy: -3, w: 3.500 }), shape(ball(100, 108, 6), red, { dx: -2, dy: -2, w: 3.500 }), line('M100 130V152', '#ffd36a', 3, 'stroke-dasharray="1 8"'),
      limb('M84 154L82 172', 11, suit), limb('M116 154L118 172', 11, suit), shape('M70 184C70 174 80 172 90 174V184Z', cape, { w: 4, dx: -2, dy: -3 }), shape('M112 184V174C120 172 134 174 134 184Z', cape, { w: 4, dx: -2, dy: -3 }),
      turn(w, 72, 104, limb('M76 104L54 122L50 134', 12, suit), shape('M44 132C50 128 58 130 60 138L56 152L52 144L48 154L45 144L38 150C38 142 40 136 44 132Z', skin, { dx: -2, dy: -3, w: 3.500 })), turn(-w, 128, 104, limb('M124 104L146 118L154 108', 12, suit), shape('M148 108C148 100 156 96 164 98L174 90L170 101L180 100L170 108L176 114L164 113C158 118 150 116 148 108Z', skin, { dx: -2, dy: -3, w: 3.500 })),
      shape('M100 100L58 104L46 58L74 80ZM100 100L142 104L156 58L126 80Z', red, { dx: -4, dy: -6 }),
      shape('M100 20C134 20 148 40 146 62C144 84 126 98 101 98C76 98 58 84 56 62C54 40 68 20 100 20Z', skin, { dx: -7, dy: -9 }),
      shape('M52 70C44 40 62 8 102 8C142 8 160 38 150 70L142 78C144 60 138 44 126 38L102 48L78 38C66 46 60 60 62 78Z', hair, { dx: -6, dy: -7 }), line('M102 46V14M84 36C80 26 82 20 88 14M122 36C126 26 122 20 118 14', '#9aa2c4', 3.500),
      shape('M56 66L40 56L58 80ZM146 66L162 56L144 80Z', skin, { dx: -2, dy: -2, w: 4 }),
      eye(84, 66, 10, '#e0142e', { brow: ko ? 0 : .5, shut: ko, white: '#ffe6e6' }), eye(120, 66, 10, '#e0142e', { brow: ko ? 0 : .5, side: -1, shut: ko, white: '#ffe6e6' }), line('M72 50L92 57M132 50L112 57', '#9aa2c4', 5),
      line('M92 84Q103 90 114 83', INK, 3.500), flat('M94 85L97 93L100 87ZM107 87L110 92L112 84Z', '#fff', `stroke="${INK}" stroke-width="1.500"`));
  },
  caballero_maldito(t, ko) {
    const st = ['#56607e', '#2c3148', '#96a4c8'], tr = ['#c89a3c', '#7a5212', '#ffe08a'], cl = ['#5a1f4e', '#320c30', '#8a3a78'], a = ko ? 0 : sin(t), b = Math.abs(a) * 4, fire = ko ? '#4a5a50' : '#5dffa0';
    const leg = (x, k) => turn(a * 16 * k, x, 142, limb(`M${x} 140V160`, 16, st), shape(`M${x - 13} 158H${x + 13}L${x + 15} 176C${x + 22} 178 ${x + 22} 184 ${x + 20} 184H${x - 14}Z`, st, { dx: -4, dy: -5 }));
    const sword = turn(ko ? 70 : 24 + a * 7, 156, 122, ko ? '' : glow(156, 50, 52, '#3dff9a', .35), shape('M144 114L142 34L156 8L170 34L168 114Z', ['#6e7896', '#383e58', '#b8c6e4'], { dx: -9, dy: 0, lit: 0 }), line('M156 26V104', fire, 4.500), line('M150 46L162 56M150 66L162 76M150 86L162 96', fire, 3), shape('M130 112C140 106 172 106 182 112L178 124C168 118 144 118 134 124Z', tr, { dx: -3, dy: -4 }), limb('M156 126V144', 8, ['#4a2a1e', '#2c160e']), shape(ball(156, 150, 7), tr, { dx: -2, dy: -2, w: 4 }));
    return shadow(58) + move(0, -b, shape(`M66 86L${n(36 - a * 5)} 164L${n(50 - a * 5)} 156L58 174L74 160L92 172L112 92Z`, cl, { dx: -6, dy: -8 })) + leg(84, 1) + leg(116, -1) + move(0, -b,
      turn(-a * 12, 62, 98, limb('M62 100L52 124', 15, st), shape('M38 118L64 122L62 142L40 140Z', st, { dx: -4, dy: -5 })),
      shape('M68 88H132L138 124L126 148H76L62 124Z', st, { dx: -8, dy: -9 }), line('M100 92V146M72 118L100 128L128 118', INK, 4), shape('M100 100L110 114L100 130L90 114Z', [fire, '#138a58', '#e8fff2'], { dx: -3, dy: -4, w: 4 }), shape('M70 142H132L126 160L114 152L101 164L88 152L76 160Z', cl, { dx: -4, dy: -5 }), shape('M70 138H132V148H70Z', tr, { dx: -2, dy: -4, w: 4 }),
      shape('M40 104C38 82 54 74 74 80L78 104L56 112Z', st, { dx: -5, dy: -6 }), shape('M46 84L34 62L60 78Z', tr, { dx: -2, dy: -3, w: 4 }),
      sword, turn(a * 7, 138, 100, limb('M138 102L154 122', 15, st), shape('M144 116L166 114L168 134L146 136Z', st, { dx: -4, dy: -5 })), shape('M160 104C162 82 146 74 126 80L122 104L144 112Z', st, { dx: -5, dy: -6 }), shape('M154 84L168 62L140 78Z', tr, { dx: -2, dy: -3, w: 4 }),
      shape('M64 44C50 40 40 26 42 6C52 20 62 24 76 26ZM138 44C152 40 162 26 160 6C150 20 140 24 126 26Z', ['#d8cdb8', '#94836c', '#fff'], { dx: -3, dy: -5 }),
      shape('M101 14C132 14 144 34 142 58L136 84L101 96L66 84L60 58C58 34 70 14 101 14Z', st, { dx: -8, dy: -9 }), shape('M95 12H107L111 52L101 62L91 52Z', tr, { dx: -3, dy: -4, w: 4 }),
      flat('M68 54L98 64L98 74L74 70ZM134 54L104 64L104 74L128 70Z', '#0c0a14', `stroke="${INK}" stroke-width="3"`), ko ? '' : glow(86, 66, 20, '#3dff9a') + glow(117, 66, 20, '#3dff9a') + flat('M76 60L95 66L93 70L79 67ZM126 60L107 66L109 70L123 67Z', '#d8ffe8'), line('M84 80V88M93 82V91M109 82V91M118 80V88', INK, 3.500));
  },
  coloso(t, ko) {
    const rock = ['#5b5278', '#332b4c', '#8d82b0'], dark = ['#453c60', '#28213c', '#6e6390'], cry = ko ? ['#6a6080', '#463e58', '#8a80a0'] : ['#d14bff', '#7a16c8', '#ffc4ff'], a = ko ? 0 : sin(t), b = Math.abs(a) * 5;
    const gem = (x, y, r, s) => g(`translate(${x} ${y}) rotate(${r}) scale(${s})`, shape('M-12 10L-14 -22L0 -48L13 -24L12 10Z', cry, { dx: -7, dy: -2, lit: 2 }), line('M0 -46L-1 8', '#fff', 2, 'opacity=".6"'));
    const arm = (x, s, k) => turn(a * 10 * k, x, 80, shape(`M${x - 16} 80L${x + 16} 76L${x + 15} 116H${x - 14}Z`, dark, { dx: -5, dy: -6 }), shape(`M${x - 25 + s * 2} 122L${x - 16 + s * 2} 106L${x + 16 + s * 2} 106L${x + 26 + s * 2} 124L${x + 22 + s * 2} 158L${x + 4 + s * 2} 166L${x - 18 + s * 2} 160Z`, rock, { dx: -8, dy: -9 }), line(`M${x - 7 + s * 2} 162V146M${x + 6 + s * 2} 164V148`, INK, 4), gem(x + s * 6, 116, s * 40, .55));
    const leg = (x, k) => move(0, -Math.max(0, a * k) * 8, shape(`M${x - 20} 148H${x + 20}L${x + 24} 184H${x - 24}Z`, dark, { dx: -6, dy: -7 }));
    return shadow(74) + leg(76, 1) + leg(126, -1) + move(0, -b, gem(58, 58, -38, 1), gem(76, 46, -16, 1.150), gem(146, 58, 40, .95), gem(130, 46, 18, 1.050), arm(30, -1, 1),
      shape('M42 72L70 48L132 46L162 70L164 114L142 158L62 160L38 118Z', rock, { dx: -11, dy: -13, lit: 2.700 }), line('M56 90L70 100L64 118L74 130M148 84L138 98L146 112', cry[0], 4), line('M60 146L78 140M144 138L130 144', INK, 4),
      ko ? '' : glow(102, 114, 48, '#d14bff'), shape('M102 86L124 104L118 132L102 144L86 132L80 104Z', cry, { dx: -7, dy: -9 }), flat('M102 96L111 106L102 128L93 106Z', '#fff', 'opacity=".75"'),
      shape('M72 50C72 26 86 14 104 14C124 14 138 28 134 52L122 68H86Z', rock, { dx: -7, dy: -8 }), gem(104, 20, 0, .6), flat('M80 40L128 38L122 56L88 57Z', '#0f0a18', `stroke="${INK}" stroke-width="3"`), ko ? eye(105, 48, 6, '', { shut: true }) : glow(105, 47, 24, '#ff6bff') + oval(105, 47, 9, 7.500, '#ffe4ff') + oval(106, 47, 3.500, 6, '#8a10d0'), line('M90 62L98 66L106 62L114 66L120 62', INK, 3.500), arm(172, 1, -1));
  },
};
