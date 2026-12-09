import { IDS, showChoropleth } from '../../map/layers';

export const MPI_BREAKS = [20, 40, 60, 80];
const LAYER = 'mpi-phan-tich';

export function showMpiLayer(map, geojson) {
  showChoropleth(map, LAYER, geojson, 'mpi', MPI_BREAKS);
  // Tô trên lớp nền nhưng dưới viền xã/phường, điểm bán và viền chọn.
  if (map.getLayer(IDS.wards.line)) map.moveLayer(LAYER, IDS.wards.line);
}

export function clearMpiLayer(map) {
  if (map.getLayer(LAYER)) map.removeLayer(LAYER);
  if (map.getSource(LAYER)) map.removeSource(LAYER);
}
