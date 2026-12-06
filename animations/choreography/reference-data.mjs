import {catalogue} from './catalogue.mjs';

const preliminaryStudy = [
  'A. Chenciner, J. Gerver, R. Montgomery, and C. Simó, in Geometry, Mechanics, and Dynamics (Springer, New York, 2002)',
  'https://doi.org/10.1007/0-387-21791-6_9',
  ['preprint; see no. 8', 'https://www.maia.ub.edu/dsg/2000/index.html'],
];
const simoPaper = [
  'European Congress of Mathematics. Progress in Mathematics, vol. 201, pp. 101–115. Birkhäuser, Basel (2001)',
  'https://doi.org/10.1007/978-3-0348-8268-2_6',
];
const preliminaryCredit = {
  links: [preliminaryStudy],
};
const simoCredit = {
  credit: 'Reported in C. Simó’s planar choreography ',
  creditLink: ['catalogue', catalogue['three-lobed-flower'].source],
  links: [simoPaper],
};
const simoThreeBodyCredit = {
  credit: 'Reported in C. Simó’s three-body choreography ',
  creditLink: ['catalogue', 'https://www.maia.ub.es/dsg/3body.html'],
  links: [[
    'C. Simó, in Celestial Mechanics: Dedicated to Donald Saari for His 60th Birthday, Contemporary Mathematics, vol. 292, pp. 209–228. American Mathematical Society, Providence (2002)',
    'https://doi.org/10.1090/conm/292/04926',
  ]],
};
const spatialCredit = {
  links: [
    [{
      authors: 'R. Calleja, C. García-Azpeitia, J.-P. Lessard, and J. D. Mireles James',
      journal: 'Nonlinearity',
      volume: '34',
      page: '313',
      year: '2021',
      arxiv: 'https://arxiv.org/abs/1901.03738',
    }, 'https://doi.org/10.1088/1361-6544/abcb08'],
  ],
};
const spatialFamiliesPaper = [{
  authors: 'R. Calleja, E. Doedel, and C. García-Azpeitia',
  journal: 'Celest. Mech. Dyn. Astron.',
  volume: '130',
  page: '48',
  year: '2018',
  arxiv: 'https://arxiv.org/abs/1702.03990',
}, 'https://doi.org/10.1007/s10569-018-9841-9'];
const liLiaoCredit = {
  credit: 'Discovered numerically in 2025',
  dataLink: ['Initial conditions', 'https://github.com/sjtu-liao/three-body/blob/main/initial-condition-of-3D-periodic-orbits.txt'],
  links: [[{
    authors: 'X. Li and S. Liao',
    journal: 'Sci. China Phys. Mech. Astron.',
    volume: '69',
    page: '119515',
    year: '2026',
    arxiv: 'https://arxiv.org/abs/2508.08568',
  }, 'https://doi.org/10.1007/s11433-026-3056-8']],
};
const threeBodyCredit = {
  credit: 'Discovered numerically in 2013',
  links: [
    [{
      authors: 'M. Šuvakov and V. Dmitrašinović',
      journal: 'Phys. Rev. Lett.',
      volume: '110',
      page: '114301',
      year: '2013',
      arxiv: 'https://arxiv.org/abs/1303.0181',
    }, 'https://doi.org/10.1103/PhysRevLett.110.114301'],
  ],
};
const ouyangXieCredit = {
  links: [[{
    authors: 'T. Ouyang and Z. Xie',
    journal: 'Physica D',
    volume: '307',
    page: '61',
    year: '2015',
    arxiv: 'https://arxiv.org/abs/1306.0119v2',
  }, 'https://doi.org/10.1016/j.physd.2015.05.015']],
};

const credits = {
  'five-body-flower-three-inner-loops': {
    credit: 'Discovered by AI from trial and error. On the same solution branch as ',
    creditLink: ['C. Simó’s case 17', 'https://www.maia.ub.edu/dsg/nbody.html'],
    creditSuffix: ', but a distinct orbit with a different braid.',
    links: [],
  },
  'celtic-knot': {
    links: [
      [{
        authors: 'J. Montaldi and K. Steckles',
        journal: 'Forum Math. Sigma',
        volume: '1',
        page: 'e5',
        year: '2013',
        arxiv: 'https://arxiv.org/abs/1305.0470',
      }, 'https://doi.org/10.1017/fms.2013.5'],
      [
        'M. E. Grant, “Possibly new solution to equal-mass three-body problem; refinement required”, Mathematics Stack Exchange (2016)',
        'https://math.stackexchange.com/questions/1851339/possibly-new-solution-to-equal-mass-three-body-problem-refinement-required',
      ],
      [{
        authors: 'M. R. Janković, V. Dmitrašinović, and M. Šuvakov',
        journal: 'Comput. Phys. Commun.',
        volume: '250',
        page: '107052',
        year: '2020',
      }, 'https://doi.org/10.1016/j.cpc.2019.107052', ['PDF', 'https://www.scl.rs/papers/MJankovic_2020_CPC.pdf']],
    ],
  },
  'five-loop-pinwheel': ouyangXieCredit,
  'nine-loop-rosette': ouyangXieCredit,
  '31-point-star': ouyangXieCredit,
  'four-rounded-loops': ouyangXieCredit,
  'four-crossed-lenses': ouyangXieCredit,
  'li-liao-1062': liLiaoCredit,
  'knot-four': {
    credit: 'Axial 9:14 in the resonance notation of Figure 8 of the 2018 paper',
    links: [spatialFamiliesPaper, ...spatialCredit.links],
  },
  'simo345-002': simoThreeBodyCredit,
  'sd2013-moth-i': threeBodyCredit,
  'sd2013-goggles': threeBodyCredit,
  'sd2013-dragonfly': threeBodyCredit,
  'sd2013-yarn': threeBodyCredit,
  'sd2013-yin-yang-i': threeBodyCredit,
  'sd2013-yin-yang-ii': threeBodyCredit,
  'daisy-nine': preliminaryCredit,
  'daisy-eleven': {
    links: [[{
      authors: 'R. Montgomery',
      journal: 'Not. Am. Math. Soc.',
      volume: '48',
      page: '471',
      year: '2001',
    }, 'https://www.ams.org/notices/200105/200105FullIssue.pdf#page=18']],
  },
  'three-lobed-flower': simoCredit,
  'bifurcated-chain': preliminaryCredit,
  'chain-four': preliminaryCredit,
  'figure-eight': {
    credit: 'Discovered numerically in 1993',
    links: [
      [{
        authors: 'C. Moore',
        journal: 'Phys. Rev. Lett.',
        volume: '70',
        page: '3675',
        year: '1993',
      }, 'https://doi.org/10.1103/PhysRevLett.70.3675'],
      [{
        authors: 'A. Chenciner and R. Montgomery',
        journal: 'Ann. Math.',
        volume: '152',
        page: '881',
        year: '2000',
        arxiv: 'https://arxiv.org/abs/math/0011268',
        note: 'Discovered independently and existence proved in a landmark 2000 paper. Brought wider attention to Moore\'s paper (little known at that point) and stimulated the search for choreographies',
      }, 'https://doi.org/10.2307/2661357'],
    ],
  },
  'super-eight': {
    credit: 'Discovered numerically by J. Gerver in 2000',
    links: [
      preliminaryStudy,
      [{
        authors: 'M. Shibayama',
        journal: 'Arch. Ration. Mech. Anal.',
        volume: '214',
        page: '77',
        year: '2014',
        arxiv: 'https://arxiv.org/abs/1307.2959',
      }, 'https://doi.org/10.1007/s00205-014-0753-x'],
    ],
  },
  polygon: {
    credit: 'Generalisation of the three-body solution discovered by Lagrange in 1772',
    links: [spatialFamiliesPaper],
  },
};

export function referenceForOrbit(id) {
  return credits[id] ?? (catalogue[id].spatial ? spatialCredit : simoCredit);
}
