# Atlas worlds: design briefs

Each project on the home page is a globe modelled in code (`platform/components/Home/Atlas/worlds/`).
A world is never a generic planet with another colour. It is one real, touchable object that the
project works with, bent into a sphere. Every brief names the object, the details that make it
true, the one thing that moves, and what would make it look generated.

Rules for all of them:

- One idea per world. If the name were hidden, the globe should still say what the project does.
- Real construction: edges have a bevel, parts have a thickness, things are held by something.
- Three sizes of detail: the silhouette, the parts, and the finish that shows only up close.
- Every world has its own stage (`platform/components/Home/Atlas/stages.ts`): the light comes from the place where the object is used, falls through something real, and leaves a shadow on the backdrop. No two stages share a set.
- No glow as decoration, no neon rims, no random noise continents, no floating particles without a reason.
- Under 240,000 triangles up close and 80,000 from afar (`__tests__/components/atlas-worlds.test.ts`).

## AURIS: a lacquer cut on the lathe

- **Object:** a black lacquer master in the middle of a pressed record on its platter, and a tonearm.
- **True details:** the groove swings with the loudness; quiet gaps between tracks; a printed label that closes the space around the globe; light falls on the record as two opposite wedges; dots on the platter rim; an S-shaped arm with a headshell, an ivory cartridge, a finger lift and a counterweight.
- **Moves:** the record turns under the stylus.
- **Light:** the lamp of the lathe rakes over the grooves from behind; a warm target lamp shines at the needle; the turning record throws broken arcs on the wall.
- **Avoid:** a planet with a ring of dust, equaliser bars.

## ML Toolkit: a stack of studio reels

- **Object:** six NAB tape reels on one spindle, each wound to a different radius.
- **True details:** three oval windows with round ends that show the rings of the wound tape, screws on the hub, brushed aluminium next to brass and bronze, the recording drawn on the edge of the tape, a paper label.
- **Moves:** reels turn both ways at their own speed; tape runs from the second reel to the last but one.
- **Light:** a machine room at night. Cold strip lights overhead, orange level meters from below, and the shadow of a reel turning on the wall.
- **Avoid:** glowing nodes, neural network lines.

## Crown Fortune: an enamelled egg in a carousel of its own cards

- **Object:** a Fabergé egg, ruby and black enamel in 22 gored segments, with the 22 real cards around it.
- **True details:** waves engraved in the metal are seen through the enamel while the coat on top stays smooth; gold ribs; two belts set with pearls; a gold wire vine on the black fields and studs on the red ones; cards with gilt edges and patterned backs.
- **Moves:** the carousel turns against the globe; the moon of the day goes around.
- **Light:** candles in front of the cards, and a pierced lantern whose stars wander over the enamel and the wall.
- **Avoid:** a crystal ball, stars and sparkles.

## Crown Dreams: a broken geode

- **Object:** an amethyst geode with a piece knocked off.
- **True details:** dull pitted crust, wavy agate bands in the break, a rim of small pale points that grow into deep violet crystals, flat faces that flash one at a time.
- **Moves:** the splinters of the lost piece drift in front of the opening.
- **Light:** moonlight through branches on the crust; the light of the dream comes from inside the stone.
- **Avoid:** a purple nebula, a gemstone with perfect symmetry.

## Crown Commend: a pangolin of comments

- **Object:** speech bubbles laid like the scales of a pangolin, each tail over the next row.
- **True details:** scales overlap, curl up at the lower edge and show wear there; horn gloss in reds and browns; raised lines of writing, round portraits, play marks; pinned comments in cream.
- **Moves:** a breath runs through the rows and raises the scales.
- **Light:** the light of a screen in a dark room, which changes with the video; the live chat rises over the wall.
- **Avoid:** flat chat icons spread over a ball, bubbles that float loose around it.

## VOTRYX: a flip-dot board

- **Object:** the flip-dot sign of a bus, closed into a globe on the arm of a desk globe. The discs are matt black on one side, lime on the other.
- **True details:** each disc sits in its own ring, hangs on an axle and has the notch that stops its turn; a scale and a rider on the arm count the round.
- **Moves:** the globe turns, the tick stays: discs flip as they come under the mark, and flip back behind it. Now and then a ring of flips runs out from it.
- **Light:** the strip lights of a hall, straight from above; the wall is a second flip-dot board, far out of focus.
- **Avoid:** bar charts, plain green coins, another ring around a planet.

## Noir & Grain: a mended tenmoku jar

- **Object:** a round stoneware jar with a neck and a foot, under tenmoku glaze, broken once and mended with gold.
- **True details:** the glaze stops above the foot in thick drips and breaks to rust on the lip; oil spots on the shoulder, hare's fur where it ran; cracks run out from one blow in short straight runs, broad there and thin where they end in the glaze; one goes up the neck to a chip in the lip, filled with gold; one piece comes from another pot.
- **Moves:** the mended side sways into the light; a belt of roasted beans, round behind and creased in front.
- **Light:** evening sun through the blinds of a closed restaurant, with hardly any fill, as in a film noir.
- **Avoid:** gold lightning, marble veins, a net of even cells: that is a football.

## FL-MCP: a groovebox without a front

- **Object:** pads, keys, walnut, brass and patch cables of a studio console.
- **True details:** four octaves of keys around the pole, with the red felt behind them; rubber pads with rounded corners in the colours of their sound; ivory knobs at the value of their channel, with a scale printed around them; knurled metal plugs; rows of step lamps.
- **Moves:** the beat runs around the globe at 120 BPM, and the keys of the tune go down with it.
- **Light:** a small stage. A breakup pattern from the front, teal from behind, one lamp that keeps the beat, and the song running over the wall as a piano roll.
- **Avoid:** a neon equaliser, floating notes.

## Kognita: a day in clockwork

- **Object:** an armillary sphere with a watch movement inside, closed in smoked glass because the data stays on the machine.
- **True details:** toothed wheels with spokes that mesh and turn at the right ratio; a balance with its blued spring; bridges, rubies and blued screws; a plate finished in perlage; hours engraved on the ring; the activity of the day as enamel pieces on three rings; a window reflected in the glass.
- **Moves:** the wheels, the balance, the rings and one hand.
- **Light:** a day goes over the glass: the sun moves behind a tall window from morning to evening. The movement stands on the wall as a shadow.
- **Avoid:** a brain, a hologram.

## APEI: a page set in lead

- **Object:** metal type in several sizes, locked line by line into a globe, and the proof pulled from it.
- **True details:** single sorts at slightly different heights; ink left in the letters; brass rules between some lines; the tricks that turn a build green ringed in red pencil.
- **Moves:** the proof strip sways.
- **Light:** the north window of a type shop, and the warm reading lamp of the proofreader.
- **Avoid:** a matrix of green characters, code floating in the air.

## References

Photographs of the real objects, looked at for construction and finish (none of them is used on the site):
[Mastering lathe](https://en.wikipedia.org/wiki/Disc_cutting_lathe),
[flip-disc display](https://en.wikipedia.org/wiki/Flip-disc_display),
[tenmoku](https://en.wikipedia.org/wiki/Tenmoku) and
[oil spot and hare's fur glazes](https://ceramicartsnetwork.org/daily/article/Oil-Spot-and-Hares-Fur-Glazes-Demystifying-Classic-Ceramic-Glazes),
[guilloché enamel](https://skyjems.ca/pages/encyclopedia-guilloche-enamel);
photographs of tape reels, Fabergé eggs, amethyst geodes, pangolin scales, kintsugi and modular synthesizers through [Openverse](https://openverse.org).

For the light:
[blinds in film noir](https://www.premiumbeat.com/blog/lighting-for-film-noir/),
[Venetian shadows](https://mubi.com/en/notebook/posts/video-essay-venetian-shadows),
[gobos on a film set](https://melies.co/cinematic-techniques/lighting/gobo-lighting) and
[in the theatre](https://theatrecrafts.com/pages/home/topics/lighting/lighting-effects/),
[raking light over a relief](https://www.conservation-wiki.com/wiki/Raking_light),
[photographs of minerals](https://mineralfyi.com/guide/photography-for-mineral-collectors).
