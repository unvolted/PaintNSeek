# Art bible

## One sentence

A toy town after bedtime: chunky, crooked, warm lamps against cold blue night.

## Shape rules

1. **Big, medium, small.** Each model has one dominant mass, one or two secondary masses and a few small accents.
2. **Nothing is straight.** Every object leans, twists or bulges by 2 to 6 degrees. Collision stays simple; only the picture is crooked.
3. **Tops are heavy.** Hats, cornices, roofs and lids are oversized, because the camera looks down.
4. **Round edges come from few sides.** Cylinders use 6 to 10 sides. Boxes with a hero or boss role get cut corners.
5. **Flat colours, no textures.** One colour per surface. Shape comes from facets and light.
6. **Silhouette first.** Each enemy type must be recognisable as a black shape: ball with a spout, tall branching pole, open canopy, wide block, thin stem with a flame.

## Palette

| Name | Hex | Use |
|---|---|---|
| Ink | `#26202e` | Darkest value: iron, eyes, gaps |
| Iron | `#45445a` | Lamp posts, ribs, bars |
| Slate | `#4f6480` | Roofs |
| Stone | `#8f8c99` | Quays, bridges |
| Cream | `#efe0bd` | Walls, smocks, paper |
| Straw | `#e3b45c` | Hat, rope, baskets |
| Wood | `#8f5c3d` | Furniture |
| Dark wood | `#5e3a30` | Trim |
| Brass | `#e0a63f` | Metal accents, clock parts |
| Copper | `#c06f42` | Otto, pipes |
| Teal | `#3f8f92` | Teapots, doors, shutters |
| Coral | `#d9583b` | Danger, awnings, boats |
| Plum | `#6b456b` | Umbrellas, velvet |
| Moss | `#5f7f45` | Greenhouse ground |
| Leaf | `#4f9a58` | Plants |
| Flame | `#ffd46b` | Light. Always self-lit |

**Meaning beats decoration.** Orange and red on the ground always mean danger. Mint always means XP. Gold outlines always mean elite. Props avoid these colours at high brightness.

## Night light

Cold hemisphere light, one pale moon with a static shadow map, and warm lamp pools baked into a top-down map. Windows and flames are self-lit. A thin rim light separates movers from the ground.

## Triangle budgets

The build script fails when a model is over budget.

| Class | Limit |
|---|---|
| Hero | 3,000 |
| Boss | 8,000 |
| Common enemy | 600 |
| Projectile, pickup | 220 |
| Interactive object | 900 |
| Building, landmark | 900 |
| Small prop, plant | 500 |

## Motion

- Heroes are skinned: idle, run, jump, slide, hit, death.
- Common enemies move in the vertex shader. A material name ending in `@1` or `@2` marks a moving part, for example a lid or a door.
- Bosses are node trees animated in code: legs, lid, keys, hands, pendulum.

## Pipeline

`npm run models` runs `art-source/build_all.py` with the `bpy` module. For each model it builds the mesh, checks the budget, saves `art-source/blend/<name>.blend`, exports `public/models/<name>.glb` and renders front, side and back views to `art-source/renders/<name>.jpg`.
