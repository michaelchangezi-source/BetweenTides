# Shower body asset provenance

The body mesh, limbs and hands in shower-body-data.js are derived from MakeHuman Community base.obj and default_weights.mhw. Only the body face group below the original head is included. Facial appearance remains the original Last Home character.

Sources retrieved 2026-11-03:
- https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj
- https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/rigs/default_weights.mhw
- https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md
- https://www.makehumancommunity.org/about/license.html

Core assets are CC0 1.0 Universal. This imports mesh/weight data only, not MakeHuman program source code. Original weights credit: (c) 2021 Data Collection AB, Joel Palmius, Jonas Hauquier. MakeHuman Team base mesh.

Additional MakeHuman core assets: default.mhskel; female-young-averagemuscle-averageweight-maxcup-maxfirmness.target; african-male-young.target; asian-male-young.target; caucasian-male-young.target. These are data assets under the same CC0 asset license. The original source files and license are preserved under tools/shower-body-source; run pack.py there to rebuild shower-body-data.js.
