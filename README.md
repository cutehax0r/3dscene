# Minimal 3D

Sometimes I need a minimal 3D graphics drawing/video production application. Just to illustrate an
idea or tell a quick story.  The idea here is that I've got the starting point for a 'real' project
that I'll eventually add to `proj` so that I can quickly get something together one-off.

## Development

This is just a bare repo with some HTML, CSS, and Javascript. Open up `js/main.js` and write something.

### Requirements

#### Configuration
The publish/deploy tools assume that you've setup a private container registry and podman server to
deploy to.  In order to keep the secrets out of files they should be stored in Keychain.

To setup the podman server:
`security add-generic-password -a "username" -s "https://podman.example.com" -w "your-password-here" -l "ENV: Podman server" -c "podman.example.com"`

To setup the private repository:
`security add-generic-password -a "username" -s "https://registry.example.com" -w "your-password-here" -l "ENV: Private container registry"`

Scripts will be able to pull the configuration they need from those keys. I use this setup for
everything so there's a good chance it's already done.

#### Software

* `Python3` to run the webserver natively.
* `Podman` to build images for production
* `gh` to handle github deployments
* `bun` to compile the javascript
* `make` to wrangle all the development tools

### Useful commands

Make is the front end for everything.

* `make help` display what you can do
* `make health` check the environment to see that it's setup correctly

#### Development

Normally you'd run `make dev` or `make server`: open a server at [http://localhost:8000/](http://localhost:8000/)
run the server via docker/nginx.

But if you really don't want to install Python3 then `make run` and `make stop` will run it via run
the server via Nginx in a container with Podman. **This will not update with changes in real time.**
These commands are intended for testing the container image rather than regular development.

#### Deployment

There are different stages to making a release that can be done indecently if you really want to.
Normally you'd run `make shipit v#.#.#` to do all of these at once.

##### Stages

There may be a time you want to slow-roll a release or perform the individual steps manually. Here
they are.

* `make release v#.#.#` makes a Github release. Makes a tag, pushes it all to github. Makes it easy
to have a partner verify changes before a broader release.

* `make publish` build a container with the current branch and push it to the private repository.
Supply a tag to push a release for that specific tag. A tag based on the current time is used.

* `make deploy [v#.#.#]` Take the most recent image (or the optionally supplied tag) and make that
live on the private podman server.

* `make deploy-github [v#.#.#]`. Deploy to github pages, either the current branch or an optionally
supplied tag. **Github pages are intended as an optional/secondary backup**. There is no rollback
here.

#### Disaster recovery

* `make rollback` Revert the podman version to the previous tag. If the most recent build sucks,
this gets something visible quickly while you clean up the mess.

* `make unrelease v#.#.#` Delete a release, something buggy, dangerous, etc.

* `make unpublish TAG`. Remove an image from the container repository. **TAG** can be found with
Likely coupled with `make unrelease` or just to clean up stale used for testing.

#### Other/Misc commands

* `make build` compile the javascript, writes to `dist/`.
* `make clean` tidy up the build directory.
* `make image` build the container using Podman.
* `make published` list the containers tagged on the private repository
* `make clean-tags` tidy up old containers. You may need to run `registry garbage-collect` to clean
up deleted container tags.

## World Building
The expectation is that models are created in blender, exported as GLTF, and then loaded into the
scene. `world.js` `makeWorld()` covers that because you're likely to need multiple models with some
special configuration to wire up 'fancy stuff' that doesn't export cleanly.

### Blender notes

### Global illumination
* light probes grids are defined by creating an empty cube and then setting some custom properties:
  * `name` the empty cube with the `gi_` prefix so the javascript can detect it. You may have multiple
  light probe volumes
  * `bounces` integer, how many bounces do the probes make when updating.
  * `bakerate` float, 1.0 = 100%. Percentage of the probes update in a single frame. A single bounces
  for all probes is 100% so if you want to update all probes with 3 bounces, set this to 300%.
  * `count `array of integers. The number of probes along the x, y, z axis inside the volume.
  * for 'emmissive materials' be sure to manage backface culling (camera) in Blender when exporting
    the GLTF so that light probes that 'clip' geometry don't cause light leaks.

### Volumetric Lighting (God rays)
* volumetric lighting fog areas are defined by creating an empty cube and setting some custom
properties:
  * `name` the empty cube with the `vol_` prefix so the javascript can detect it. You can have multiple
  * `density` controls how strong the fog effect is in the volume, it's a float.
  * Lights in the scene can be configured to cast (or not cast) god rays by setting a custom property
    on the light (light properties panel, not object properties panel). The name is `godrays` and
  it's a boolean: true = on, the default is on so add and set to false to disable.

### Shadows
* Lights can be configured to cast (or not cast) shadows by setting a custom property on the light
  (light properties panel, not object properties panel). The name is `shadow` and it's a boolean:
  * `true` the light always casts shadows, unless shadows are turned off in the settings.
  * `false` the light never casts shadows, whatever the settings say.
  * not set: the light follows the `shadows.mode` setting: `off` (no shadows), `auto` (only lights
    with `shadow` set to true), or `force` (every light except those set to false).

### Reflections
* Create a material with the `mirror_` prefix. The javascript will replace that with a call to
`reflector()`. Reflectors re-render the scene so they are expensive.

### Export GLTF
To get the blender objects they must be expected as GLTF/GLB 2.0. Make sure to choose the following
options in the export:
  * Include: Data:
    * Custom properties
    * Punctual Lights
  * Data: Lighting Mode:
    * Unitless

## Rendering / Post Processing
### Anti-aliasing
### Tone Mapping
### HDR
HDR is a bit of a mine field. There's no good way to know what the display is capable of so you
really need to just hope for the best. For a macbook at mid-brightness you'll be around 300 nits so
a headroom of 3 means we can have max SDR brightness at around 900 nits - just shy of the peak full
screen brightness of 1000.

A TV might be able to do 10,000 for a tiny area but something like 3000 over a 10% window is
probably the upper end for a pretty good UHD screen with SDR white at around 600 nits. This means
you might want to do ~5x headroom here.

Normal SDR content usually targets 203 nits for full white, then most scenes set 1000 for 'bright',
but might do that inside a 4000-max container for very rare specular highlights. Choosing good
defaults here is going to need some work.
### Depth of Field
### Bloom
### Ambient Occlusion
### Global illumination (gi)
### Vignette
### Shadows
### Panini Projection

## Settings.json Settings.json defines values that are used to control rendering quality. The
`_default` preset is used as a base, and then custom presets can be defined that inherit from
default and override properties. For debug purposes you can also override any specific property with
`?property.name=value` as a query parameter.

You can set a default render quality in the `quality` key in `settings.json`.


## Todo List

There are a bunch of things I use in almost everything I do:

* Particle systems with some common effects
* Weather effects

Etc.
