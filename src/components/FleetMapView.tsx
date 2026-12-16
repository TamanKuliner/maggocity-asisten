import { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
  useApiLoadingStatus,
  APILoadingStatus,
} from '@vis.gl/react-google-maps';
import { Navigation, Radio, Truck, Clock } from 'lucide-react';
import { FleetUnit, HUB_CENTER, WasteReport } from '../types/maggocity';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

interface LatLngPoint {
  lat: number;
  lng: number;
}

interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
}

interface MapsPolylineHandle {
  setOptions: (opts: {
    strokeColor?: string;
    strokeOpacity?: number;
    strokeWeight?: number;
  }) => void;
  setMap: (map: unknown | null) => void;
  getMap: () => unknown | null;
}

interface MapsRouteHandle {
  createPolylines: () => MapsPolylineHandle[];
  viewport?: unknown;
  distanceMeters?: number;
  durationMillis?: number;
}

interface ComputeRoutesResponse {
  routes?: MapsRouteHandle[];
}

function serializeEndpoint(loc: LatLngPoint): string {
  return `${loc.lat.toFixed(5)},${loc.lng.toFixed(5)}`;
}

function CourierRouteLayer({
  origin,
  destination,
  waypoints,
  onSummary,
}: {
  origin: LatLngPoint;
  destination: LatLngPoint;
  waypoints: LatLngPoint[];
  onSummary: (summary: RouteSummary | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes') as
    | {
        Route: {
          computeRoutes: (req: Record<string, unknown>) => Promise<ComputeRoutesResponse>;
        };
      }
    | null;
  const polylinesRef = useRef<MapsPolylineHandle[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<ComputeRoutesResponse>;
  } | null>(null);
  const onSummaryRef = useRef(onSummary);
  const originRef = useRef(origin);
  const destRef = useRef(destination);
  const waypointsRef = useRef(waypoints);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    onSummaryRef.current = onSummary;
    originRef.current = origin;
    destRef.current = destination;
    waypointsRef.current = waypoints;
  });

  const originKey = serializeEndpoint(origin);
  const destKey = serializeEndpoint(destination);
  const intermediatesKey = waypoints.map(serializeEndpoint).join('|');

  useEffect(() => {
    if (!routesLib || !map) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      return;
    }

    const requestKey = `${originKey}->${intermediatesKey}->${destKey}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: Promise<ComputeRoutesResponse>;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const intermediates = waypointsRef.current.map((loc) => ({
        location: { lat: loc.lat, lng: loc.lng },
      }));

      const request = {
        origin: { lat: originRef.current.lat, lng: originRef.current.lng },
        destination: { lat: destRef.current.lat, lng: destRef.current.lng },
        ...(intermediates.length > 0 ? { intermediates } : {}),
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    setRouteError(null);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        if (!routes || routes.length === 0) {
          onSummaryRef.current(null);
          return;
        }
        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((poly) => {
          poly.setOptions({
            strokeColor: '#059669',
            strokeOpacity: 0.92,
            strokeWeight: 5,
          });
          poly.setMap(map);
        });
        polylinesRef.current = newPolylines;
        if (primaryRoute.viewport) {
          (map as unknown as { fitBounds: (bounds: unknown) => void }).fitBounds(
            primaryRoute.viewport
          );
        }
        onSummaryRef.current({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        const errMsg = err instanceof Error ? err.message : String(err);
        if (
          errMsg.includes('RESOURCE_EXHAUSTED') ||
          errMsg.includes('OVER_QUERY_LIMIT') ||
          errMsg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setRouteError('Rute GPS menunggu koneksi atau batas kuota peta.');
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey, intermediatesKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  if (!routeError) return null;
  return (
    <div className="absolute bottom-3 left-3 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-amber-700 dark:text-amber-300 shadow-sm">
      {routeError}
    </div>
  );
}

function SelectableMarker({
  position,
  title,
  background,
  borderColor,
  glyphColor,
  glyphText,
  details,
}: {
  position: LatLngPoint;
  title: string;
  background: string;
  borderColor: string;
  glyphColor: string;
  glyphText: string;
  details: string;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={title}
        onClick={() => setOpen((v) => !v)}
      >
        <Pin
          background={background}
          borderColor={borderColor}
          glyphColor={glyphColor}
          glyphText={glyphText}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)} maxWidth={240}>
          <div className="text-slate-900 p-1 space-y-1">
            <p className="font-semibold text-xs">{title}</p>
            <p className="text-[11px] text-slate-600">{details}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function MapStatusMonitor() {
  const status = useApiLoadingStatus();
  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE || status === APILoadingStatus.FAILED) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }, [status]);
  return null;
}

export function FleetMapView({
  reports,
  fleet,
  liveTracking,
  onToggleLiveTracking,
  onDispatchCourierAlert,
}: {
  reports: WasteReport[];
  fleet: FleetUnit[];
  liveTracking: boolean;
  onToggleLiveTracking: () => void;
  onDispatchCourierAlert: (fleetUnit: FleetUnit) => void;
}) {
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [selectedFleetId, setSelectedFleetId] = useState<string>(fleet[0]?.id ?? 'fleet_ev_01');

  const activeFleet = fleet.find((f) => f.id === selectedFleetId) ?? fleet[0];
  const activeStops = reports
    .filter((r) => r.status !== 'Diproses di Hub BSF')
    .slice(0, 4);

  const waypoints = activeStops.map((s) => ({ lat: s.lat, lng: s.lng }));

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Pemetaan Rute GPS Tercepat &amp; Pelacakan Armada Langsung
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {activeStops.length} titik jemput aktif ·{' '}
            {routeSummary
              ? `${(routeSummary.distanceMeters / 1000).toFixed(1)} km · Estimasi ${Math.max(
                  1,
                  Math.round(routeSummary.durationMillis / 60000)
                )} menit`
              : 'Menghitung rute optimal ke Hub BSF'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLiveTracking}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[40px] ${
              liveTracking
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            {liveTracking ? 'Pelacakan GPS Aktif' : 'Aktifkan Pelacakan Live'}
          </button>
          {activeFleet && (
            <button
              type="button"
              onClick={() => onDispatchCourierAlert(activeFleet)}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[40px]"
            >
              <Navigation className="w-3.5 h-3.5" />
              Kirim Notifikasi Kurir
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 relative h-[360px] md:h-[430px] bg-slate-100 dark:bg-slate-800">
          {MAPS_API_KEY ? (
            <APIProvider
              apiKey={MAPS_API_KEY}
              libraries={['routes', 'marker']}
              language="id"
              region="ID"
            >
              <MapStatusMonitor />
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={HUB_CENTER}
                defaultZoom={14}
                gestureHandling="greedy"
                disableDefaultUI={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                className="w-full h-full"
              >
                <SelectableMarker
                  position={HUB_CENTER}
                  title="Hub Biokonversi MaggoCity"
                  background="#047857"
                  borderColor="#064e3b"
                  glyphColor="#ffffff"
                  glyphText="H"
                  details="Pusat Pengolahan BSF & Sinkronisasi SiklusKita"
                />

                {activeStops.map((stop, idx) => (
                  <SelectableMarker
                    key={stop.id}
                    position={{ lat: stop.lat, lng: stop.lng }}
                    title={`${idx + 1}. ${stop.reporterName}`}
                    background={stop.sourceType === 'tamankuliner' ? '#d97706' : '#0284c7'}
                    borderColor="#1e293b"
                    glyphColor="#ffffff"
                    glyphText={String(idx + 1)}
                    details={`${stop.category} · ${stop.weightKg} kg · ${stop.status}`}
                  />
                ))}

                {fleet.map((unit) => (
                  <SelectableMarker
                    key={unit.id}
                    position={{ lat: unit.lat, lng: unit.lng }}
                    title={unit.name}
                    background="#111827"
                    borderColor="#10b981"
                    glyphColor="#34d399"
                    glyphText="EV"
                    details={`Pengemudi: ${unit.driverName} · Muatan ${unit.loadKg}/${unit.capacityKg} kg · ETA ${unit.etaMinutes} mnt`}
                  />
                ))}

                {activeFleet && (
                  <CourierRouteLayer
                    origin={{ lat: activeFleet.lat, lng: activeFleet.lng }}
                    destination={HUB_CENTER}
                    waypoints={waypoints}
                    onSummary={setRouteSummary}
                  />
                )}
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Peta Google Maps sedang menunggu kunci API.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Koordinat GPS armada dan titik jemput tetap tercatat secara real-time di panel kanan.
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Armada Aktif Real-Time
            </h4>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {fleet.length} unit online
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {fleet.map((unit) => {
              const isSelected = unit.id === selectedFleetId;
              const loadPct = Math.min(100, Math.round((unit.loadKg / unit.capacityKg) * 100));
              return (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => setSelectedFleetId(unit.id)}
                  className={`w-full text-left py-3 px-2 rounded-lg transition-colors ${
                    isSelected
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      {unit.name}
                    </span>
                    <span
                      className={`text-xs font-mono tabular-nums flex items-center gap-1 ${
                        (unit.delayMinutes ?? 0) >= 15 || unit.etaMinutes >= 25
                          ? 'text-amber-700 dark:text-amber-400 font-semibold'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      ETA {unit.etaMinutes} mnt
                      {(unit.delayMinutes ?? 0) > 0 ? ` (+${unit.delayMinutes}m)` : ''}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {unit.driverName} · {unit.vehicleType}
                  </p>
                  {unit.delayReason && (unit.delayMinutes ?? 0) > 0 && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5 truncate">
                      Kendala rute: {unit.delayReason}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    Tujuan: {unit.activeRouteStop}
                  </p>
                  <div className="mt-2 space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <span>Muatan {unit.loadKg} kg</span>
                      <span>Kapasitas {loadPct}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full"
                        style={{ width: `${loadPct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Urutan Jemput Terdekat (GPS)
            </p>
            <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              {activeStops.map((stop, index) => (
                <li key={stop.id} className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    {index + 1}. {stop.reporterName}
                  </span>
                  <span className="font-mono tabular-nums shrink-0 text-slate-800 dark:text-slate-200">
                    {stop.weightKg} kg
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
