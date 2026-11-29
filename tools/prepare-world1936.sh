#!/usr/bin/env bash
set -euo pipefail

geo_dir=${1:?Usage: bash tools/prepare-world1936.sh SCRATCH_DIRECTORY}
archive=https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson
terrain=https://s3.amazonaws.com/elevation-tiles-prod/terrarium/4
mkdir -p "$geo_dir/tiles"
for layer in admin_0_countries admin_1_states_provinces lakes populated_places rivers_lake_centerlines; do
  name="ne_10m_$layer.geojson"
  curl --fail --silent --show-error --retry 3 --output "$geo_dir/$name" "$archive/$name"
done
for x in {0..15}; do
  for y in {2..11}; do printf '%s %s\n' "$x" "$y"; done
done | xargs -n 2 -P 12 bash -c 'curl --fail --silent --show-error --retry 3 --output "$1/tiles/${3}_${4}.png" "$2/$3/$4.png"' shard "$geo_dir" "$terrain"
