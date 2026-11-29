# Data sources

Base data in `data/` is CC BY 4.0 (see `DATA-LICENSE.md`). The third-party inputs it was made from keep their own terms:

| Data | Used for | Source and terms |
| --- | --- | --- |
| Natural Earth 1:10m (admin 0 countries, admin 1 states and provinces, Europe lakes and rivers) | Coasts, unchanged frontiers, lakes, rivers | [naturalearthdata.com](https://www.naturalearthdata.com/), public domain |
| Terrain Tiles (terrarium encoding, zoom 6) | Height | [Terrain Tiles on AWS Open Data](https://registry.opendata.aws/terrain-tiles/). Attribution as the dataset requires, including: SRTM and GMTED2010 courtesy of the U.S. Geological Survey; ETOPO1 courtesy of NOAA; "Produced using Copernicus data and information funded by the European Union - EU-DEM layers". Full list: [tilezen/joerd attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| 1936 frontiers (Corridor, Danzig, Wilno line, Riga line) | Moved borders | Hand-digitised for this project from period maps; approximate |

Add a row here for every new third-party input. Only data whose terms allow publishing goes in this repository.
