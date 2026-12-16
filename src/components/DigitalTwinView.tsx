/// <reference types="google.maps" />
import React, { useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Box,
  GitCompareArrows,
  Globe2,
  History,
  Layers,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { fetchDigitalTwinApi } from '../api';
import { useGoogleMapsKey } from '../hooks/useGoogleMapsKey';
import type {
  DigitalTwinInfrastructureAsset,
  DigitalTwinResponse,
  DistrictHotspotMetric,
  SeverityLevel,
} from '../types';

interface DigitalTwinViewProps {
  onNavigateToComplaints: (district?: string) => void;
  onNavigateToCluster: (clusterId: string) => void;
}

const MP_CENTER = { lat: 23.4733, lng: 77.9479 };

const SEVERITY_COLOR: Record<SeverityLevel, string> = {
  Critical: '#f43f5e',
  High: '#f59e0b',
  Medium: '#38bdf8',
  Low: '#64748b',
};

const GeoJsonAndHeatmapOverlay: React.FC<{
  data: DigitalTwinResponse;
  showBoundaries: boolean;
  showHeatmap: boolean;
  selectedDistrict: string;
  onSelectDistrict: (d: string) => void;
}> = ({ data, showBoundaries, showHeatmap, selectedDistrict, onSelectDistrict }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    const dataLayer = new google.maps.Data();
    if (showBoundaries) {
      dataLayer.setMap(map);
      dataLayer.addGeoJson(data.boundariesGeoJson as unknown as object);
      dataLayer.setStyle((feature) => {
        const distName = String(feature.getProperty('district') || '');
        const metric = data.districts.find((d) => d.district === distName);
        const isSel = selectedDistrict === distName;
        const fillColor = metric ? SEVERITY_COLOR[metric.severity] : '#38bdf8';
        return {
          fillColor,
          fillOpacity: isSel ? 0.42 : 0.2,
          strokeColor: isSel ? '#f8fafc' : '#7dd3fc',
          strokeWeight: isSel ? 2.5 : 1.2,
          clickable: true,
        };
      });
      dataLayer.addListener('click', (ev: google.maps.Data.MouseEvent) => {
        const distName = String(ev.feature.getProperty('district') || '');
        if (distName) onSelectDistrict(distName);
      });
    }

    const circles: google.maps.Circle[] = [];
    if (showHeatmap) {
      data.heatmapCells.forEach((cell) => {
        const circle = new google.maps.Circle({
          map,
          center: { lat: cell.lat, lng: cell.lng },
          radius: 12000 + cell.weight * 4500,
          fillColor: cell.weight >= 3 ? '#f43f5e' : cell.weight >= 2 ? '#f59e0b' : '#38bdf8',
          fillOpacity: 0.24,
          strokeWeight: 0,
          clickable: false,
        });
        circles.push(circle);
      });
    }

    return () => {
      dataLayer.setMap(null);
      circles.forEach((c) => c.setMap(null));
    };
  }, [map, data, showBoundaries, showHeatmap, selectedDistrict, onSelectDistrict]);

  return null;
};

const AssetMarkerItem: React.FC<{
  asset: DigitalTwinInfrastructureAsset;
  onSelect: (
    asset: DigitalTwinInfrastructureAsset,
    anchor: google.maps.marker.AdvancedMarkerElement | null,
  ) => void;
}> = ({ asset, onSelect }) => {
  const [markerRef, markerInstance] = useAdvancedMarkerRef();
  const color = SEVERITY_COLOR[asset.severity];

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: asset.lat, lng: asset.lng }}
      title={`${asset.name} (${asset.district})`}
      onClick={() => onSelect(asset, markerInstance)}
    >
      <Pin
        background={color}
        borderColor="#0f172a"
        glyphColor="#ffffff"
        glyphText={String(asset.linkedComplaints)}
        scale={0.95}
      />
    </AdvancedMarker>
  );
};

const GoogleTwinMapCanvas: React.FC<{
  data: DigitalTwinResponse;
  selectedDistrict: string;
  onSelectDistrict: (d: string) => void;
  showBoundaries: boolean;
  showHeatmap: boolean;
  showAssets: boolean;
  is3DTilt: boolean;
  onNavigateToCluster: (id: string) => void;
  onFallbackRequested: () => void;
}> = ({
  data,
  selectedDistrict,
  onSelectDistrict,
  showBoundaries,
  showHeatmap,
  showAssets,
  is3DTilt,
  onNavigateToCluster,
  onFallbackRequested,
}) => {
  const status = useApiLoadingStatus();
  const [activeAsset, setActiveAsset] = useState<{
    asset: DigitalTwinInfrastructureAsset;
    anchor: google.maps.marker.AdvancedMarkerElement | null;
  } | null>(null);

  useEffect(() => {
    if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
      onFallbackRequested();
    }
  }, [status, onFallbackRequested]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-white/80 h-[430px] bg-[#DCE4F0]">
      {status === APILoadingStatus.LOADING && (
        <div className="absolute inset-0 z-10 bg-slate-100/80 flex items-center justify-center text-xs text-slate-700 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
          Initializing Google Maps Digital Twin...
        </div>
      )}
      <GoogleMap
        style={{ width: '100%', height: '100%' }}
        defaultCenter={MP_CENTER}
        defaultZoom={6.2}
        tilt={is3DTilt ? 45 : 0}
        heading={is3DTilt ? 15 : 0}
        mapId="DEMO_MAP_ID"
        colorScheme="LIGHT"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        gestureHandling="greedy"
        streetViewControl={false}
        fullscreenControl={false}
      >
        <GeoJsonAndHeatmapOverlay
          data={data}
          showBoundaries={showBoundaries}
          showHeatmap={showHeatmap}
          selectedDistrict={selectedDistrict}
          onSelectDistrict={onSelectDistrict}
        />

        {showAssets &&
          data.infrastructureAssets.map((asset) => (
            <AssetMarkerItem
              key={asset.id}
              asset={asset}
              onSelect={(a, anchor) => setActiveAsset({ asset: a, anchor })}
            />
          ))}

        {activeAsset && activeAsset.anchor && (
          <InfoWindow
            anchor={activeAsset.anchor}
            maxWidth={280}
            onCloseClick={() => setActiveAsset(null)}
          >
            <div className="p-1 text-slate-900 space-y-1">
              <div className="text-[11px] font-mono text-slate-500">
                {activeAsset.asset.district} &middot; {activeAsset.asset.serviceLayer}
              </div>
              <div className="text-xs font-bold">{activeAsset.asset.name}</div>
              <div className="text-[11px] text-slate-700">
                {activeAsset.asset.linkedComplaints} grievances &middot; {activeAsset.asset.repeatRate}% repeat
              </div>
              {activeAsset.asset.clusterId && (
                <button
                  type="button"
                  onClick={() => onNavigateToCluster(activeAsset.asset.clusterId!)}
                  className="mt-1 px-2 py-1 text-[11px] font-medium bg-sky-600 text-white rounded hover:bg-sky-700"
                >
                  Open Root-Cause Cluster
                </button>
              )}
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
};

// Interactive 2.5D Isometric Choropleth SVG Twin (works seamlessly offline/headless & for 3D-like extrusion inspection)
const IsometricTwinCanvas: React.FC<{
  data: DigitalTwinResponse;
  selectedDistrict: string;
  onSelectDistrict: (d: string) => void;
  showHeatmap: boolean;
  showAssets: boolean;
}> = ({ data, selectedDistrict, onSelectDistrict, showHeatmap, showAssets }) => {
  const project = (lng: number, lat: number): [number, number] => {
    const nx = ((lng - 74.0) / 8.5) * 680 + 80;
    const ny = ((26.6 - lat) / 5.4) * 340 + 45;
    return [Math.round(nx * 10) / 10, Math.round(ny * 10) / 10];
  };

  return (
    <div className="relative rounded-xl neu-well p-3 overflow-hidden">
      <div className="flex items-center justify-between text-[11px] text-slate-600 mb-2">
        <span>2.5D Extruded Madhya Pradesh Choropleth Twin (GeoJSON Boundaries)</span>
        <span>Click any district polygon or extrusion pillar to inspect</span>
      </div>
      <svg
        viewBox="0 0 840 430"
        className="w-full h-[380px] select-none"
        role="img"
        aria-label="Madhya Pradesh 2.5D District Digital Twin"
      >
        <defs>
          <linearGradient id="twinBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#edf2f8" />
            <stop offset="100%" stopColor="#dfe7f2" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="840" height="430" rx="12" fill="url(#twinBg)" />

        {/* Subtle spatial grid */}
        {Array.from({ length: 8 }).map((_, i) => (
          <line
            key={`gx-${i}`}
            x1={60 + i * 100}
            y1={20}
            x2={60 + i * 100}
            y2={410}
            stroke="#cbd5e1"
            strokeWidth="0.8"
            strokeDasharray="3 4"
          />
        ))}
        {Array.from({ length: 5 }).map((_, i) => (
          <line
            key={`gy-${i}`}
            x1={20}
            y1={50 + i * 80}
            x2={820}
            y2={50 + i * 80}
            stroke="#cbd5e1"
            strokeWidth="0.8"
            strokeDasharray="3 4"
          />
        ))}

        {/* GeoJSON District Polygons */}
        {data.boundariesGeoJson.features.map((feat) => {
          const distName = feat.properties.district;
          const metric = data.districts.find((d) => d.district === distName);
          const isSelected = selectedDistrict === distName;
          const ring = feat.geometry.coordinates[0] || [];
          const points = ring.map(([lng, lat]) => project(lng, lat).join(',')).join(' ');
          const fill = metric ? SEVERITY_COLOR[metric.severity] : '#0284c7';

          return (
            <polygon
              key={distName}
              points={points}
              fill={fill}
              fillOpacity={isSelected ? 0.36 : 0.16}
              stroke={isSelected ? '#0284c7' : '#0ea5e9'}
              strokeWidth={isSelected ? 2.4 : 1.1}
              className="cursor-pointer transition-all"
              onClick={() => onSelectDistrict(distName)}
            />
          );
        })}

        {/* Heatmap Pulses */}
        {showHeatmap &&
          data.heatmapCells.map((cell, idx) => {
            const [cx, cy] = project(cell.lng, cell.lat);
            return (
              <circle
                key={`hm-${idx}`}
                cx={cx}
                cy={cy}
                r={10 + cell.weight * 4}
                fill={cell.weight >= 3 ? '#f43f5e' : '#f59e0b'}
                fillOpacity={0.22}
                pointerEvents="none"
              />
            );
          })}

        {/* 2.5D Extruded District Volume Pillars */}
        {data.districts.map((d) => {
          const [cx, cy] = project(d.lng, d.lat);
          const pillarH = Math.min(58, Math.max(14, Math.round(d.totalComplaints * 0.72)));
          const color = SEVERITY_COLOR[d.severity];
          const isSelected = selectedDistrict === d.district;
          return (
            <g
              key={d.district}
              className="cursor-pointer"
              onClick={() => onSelectDistrict(d.district)}
            >
              <rect
                x={cx - 8}
                y={cy - pillarH}
                width={16}
                height={pillarH}
                rx={3}
                fill={color}
                fillOpacity={0.9}
                stroke={isSelected ? '#0284c7' : '#ffffff'}
                strokeWidth={isSelected ? 2.2 : 1.2}
              />
              <text
                x={cx}
                y={cy - pillarH - 6}
                textAnchor="middle"
                fill="#0f172a"
                fontSize="10"
                fontWeight="700"
              >
                {d.district} ({d.totalComplaints})
              </text>
            </g>
          );
        })}

        {/* Infrastructure Asset Nodes */}
        {showAssets &&
          data.infrastructureAssets.map((a) => {
            const [ax, ay] = project(a.lng, a.lat);
            return (
              <circle
                key={a.id}
                cx={ax}
                cy={ay}
                r={4.2}
                fill="#ffffff"
                stroke="#0284c7"
                strokeWidth={1.6}
                pointerEvents="none"
              />
            );
          })}
      </svg>
    </div>
  );
};

export const DigitalTwinView: React.FC<DigitalTwinViewProps> = ({
  onNavigateToComplaints,
  onNavigateToCluster,
}) => {
  const { apiKey } = useGoogleMapsKey();

  const [serviceLayer, setServiceLayer] = useState('All');
  const [historyDayOffset, setHistoryDayOffset] = useState<number>(0);
  const [data, setData] = useState<DigitalTwinResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [twinMode, setTwinMode] = useState<'google' | 'isometric'>(apiKey ? 'google' : 'isometric');
  const [mapsFallbackNote, setMapsFallbackNote] = useState<boolean>(false);

  useEffect(() => {
    if (apiKey && !mapsFallbackNote) {
      setTwinMode('google');
    }
  }, [apiKey, mapsFallbackNote]);
  const [is3DTilt, setIs3DTilt] = useState(true);
  const [showBoundaries, setShowBoundaries] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showAssets, setShowAssets] = useState(true);

  const [selectedDistrict, setSelectedDistrict] = useState('Sehore');
  const [compareDistrictA, setCompareDistrictA] = useState('Sehore');
  const [compareDistrictB, setCompareDistrictB] = useState('Indore');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchDigitalTwinApi({ serviceLayer, historyDayOffset })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load Digital Twin.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [serviceLayer, historyDayOffset]);

  const activeMetric: DistrictHotspotMetric | undefined = useMemo(() => {
    return data?.districts.find((d) => d.district === selectedDistrict) || data?.districts[0];
  }, [data, selectedDistrict]);

  const metricA = data?.districts.find((d) => d.district === compareDistrictA);
  const metricB = data?.districts.find((d) => d.district === compareDistrictB);

  const activeSnapshot = data?.historicalSnapshots.find((s) => s.daysOffset === historyDayOffset);

  if (loading && !data) {
    return (
      <div className="navy-glass rounded-2xl p-10 text-center text-sm text-slate-600 flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
        Loading Madhya Pradesh Digital Twin &amp; GeoJSON layers...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-rose-50 border border-rose-300 rounded-2xl p-6 text-xs text-rose-800">
        {error || 'Unable to load Digital Twin data.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls & Layer Bar */}
      <section className="navy-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 mb-1">
              <Globe2 className="w-4 h-4" />
              Madhya Pradesh Spatial Governance Twin
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Interactive District Digital Twin, Heatmap &amp; Historical Playback
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {data.privacyNotice} &middot; {data.boundaryLicenseNote}
            </p>
          </div>

          <div className="inline-flex items-center p-1 neu-well rounded-xl text-xs">
            {apiKey && (
              <button
                type="button"
                onClick={() => setTwinMode('google')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                  twinMode === 'google' ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Live Google Maps Twin
              </button>
            )}
            <button
              type="button"
              onClick={() => setTwinMode('isometric')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors ${
                twinMode === 'isometric' ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              2.5D Choropleth Twin
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-slate-300/70 items-center">
          <div className="md:col-span-4">
            <label htmlFor="dt-service" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Service-Specific Layer
            </label>
            <select
              id="dt-service"
              value={serviceLayer}
              onChange={(e) => setServiceLayer(e.target.value)}
              className="w-full px-3 py-2 text-xs navy-input rounded-lg"
            >
              <option value="All">All Civic Services</option>
              {data.serviceLayers.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5">
            <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1">
              <span className="inline-flex items-center gap-1 font-semibold">
                <History className="w-3.5 h-3.5 text-sky-600" />
                Historical Playback Window:
              </span>
              <span className="font-mono text-sky-700 font-semibold">
                {activeSnapshot?.windowLabel || (historyDayOffset === 0 ? 'Current' : `${historyDayOffset}d ago`)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {data.historicalSnapshots.map((snap) => (
                <button
                  key={snap.daysOffset}
                  type="button"
                  onClick={() => setHistoryDayOffset(snap.daysOffset)}
                  className={`flex-1 py-1.5 px-2 text-[11px] font-medium rounded-lg transition-colors ${
                    historyDayOffset === snap.daysOffset
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'neu-btn text-slate-700'
                  }`}
                >
                  {snap.daysOffset === 0 ? 'Current' : `${snap.daysOffset}d ago`}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-3 flex flex-wrap gap-1.5 justify-end">
            <button
              type="button"
              onClick={() => setShowBoundaries((v) => !v)}
              className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border ${
                showBoundaries
                  ? 'bg-sky-100 border-sky-400 text-sky-800'
                  : 'neu-btn text-slate-500'
              }`}
            >
              Boundaries
            </button>
            <button
              type="button"
              onClick={() => setShowHeatmap((v) => !v)}
              className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border ${
                showHeatmap
                  ? 'bg-rose-100 border-rose-400 text-rose-800'
                  : 'neu-btn text-slate-500'
              }`}
            >
              Heatmap
            </button>
            <button
              type="button"
              onClick={() => setShowAssets((v) => !v)}
              className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border ${
                showAssets
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-800'
                  : 'neu-btn text-slate-500'
              }`}
            >
              Assets ({data.infrastructureAssets.length})
            </button>
            {twinMode === 'google' && (
              <button
                type="button"
                onClick={() => setIs3DTilt((v) => !v)}
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border ${
                  is3DTilt
                    ? 'bg-sky-100 border-sky-400 text-sky-800'
                    : 'neu-btn text-slate-500'
                }`}
              >
                3D Tilt {is3DTilt ? '45°' : '0°'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Twin Viewport + Selected District Drilldown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 navy-glass rounded-2xl p-4">
          {twinMode === 'google' && apiKey ? (
            <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="IN">
              <GoogleTwinMapCanvas
                data={data}
                selectedDistrict={selectedDistrict}
                onSelectDistrict={setSelectedDistrict}
                showBoundaries={showBoundaries}
                showHeatmap={showHeatmap}
                showAssets={showAssets}
                is3DTilt={is3DTilt}
                onNavigateToCluster={onNavigateToCluster}
                onFallbackRequested={() => {
                  setMapsFallbackNote(true);
                  setTwinMode('isometric');
                }}
              />
            </APIProvider>
          ) : (
            <div className="space-y-2">
              {mapsFallbackNote && (
                <div className="text-[11px] text-amber-900 bg-amber-100 border border-amber-300 rounded-lg px-3 py-2">
                  Switched to 2.5D Isometric Twin because Google Maps tiles could not load on this host (check API key HTTP referrer allowlist and Maps JavaScript API).
                </div>
              )}
              <IsometricTwinCanvas
                data={data}
                selectedDistrict={selectedDistrict}
                onSelectDistrict={setSelectedDistrict}
                showHeatmap={showHeatmap}
                showAssets={showAssets}
              />
            </div>
          )}
        </div>

        {/* Clickable District Drilldown */}
        <div className="lg:col-span-4 space-y-4">
          {activeMetric && (
            <div className="navy-glass rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-sky-700 font-semibold">
                    District Drilldown &middot; {activeMetric.region}
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mt-0.5">{activeMetric.district}</h3>
                </div>
                <span className="px-2.5 py-1 text-[11px] font-semibold rounded border border-sky-300 bg-sky-100 text-sky-800">
                  {activeMetric.severity}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="neu-well rounded-xl p-3">
                  <div className="text-slate-500">Complaints</div>
                  <div className="text-lg font-mono font-bold text-slate-900 mt-0.5">
                    {activeMetric.totalComplaints}
                  </div>
                </div>
                <div className="neu-well rounded-xl p-3">
                  <div className="text-slate-500">Repeat Rate</div>
                  <div className="text-lg font-mono font-bold text-rose-700 mt-0.5">
                    {activeMetric.repeatRate}%
                  </div>
                </div>
                <div className="neu-well rounded-xl p-3">
                  <div className="text-slate-500">Active Clusters</div>
                  <div className="text-lg font-mono font-bold text-sky-700 mt-0.5">
                    {activeMetric.activeClusters}
                  </div>
                </div>
                <div className="neu-well rounded-xl p-3">
                  <div className="text-slate-500">Anomaly Z-Score</div>
                  <div className="text-lg font-mono font-bold text-amber-700 mt-0.5">
                    {activeMetric.anomalyScore}
                  </div>
                </div>
              </div>

              <div className="text-xs text-slate-600">
                Primary Department Pressure:{' '}
                <strong className="text-slate-900">{activeMetric.topDepartment}</strong>
              </div>

              <button
                type="button"
                onClick={() => onNavigateToComplaints(activeMetric.district)}
                className="w-full py-2 text-xs font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 shadow-[4px_4px_12px_rgba(2,132,199,0.28)] transition-colors"
              >
                Inspect {activeMetric.district} Grievances
              </button>
            </div>
          )}

          {/* Infrastructure Issues List */}
          <div className="navy-glass rounded-2xl p-4 space-y-2.5 max-h-60 overflow-y-auto">
            <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-sky-600" />
              Cluster-Linked Infrastructure Assets
            </div>
            {data.infrastructureAssets
              .filter((a) => !selectedDistrict || a.district === selectedDistrict)
              .slice(0, 6)
              .map((asset) => (
                <div
                  key={asset.id}
                  className="neu-well rounded-xl p-2.5 text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{asset.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {asset.serviceLayer} &middot; {asset.linkedComplaints} reports ({asset.repeatRate}% repeat)
                    </div>
                  </div>
                  {asset.clusterId && (
                    <button
                      type="button"
                      onClick={() => onNavigateToCluster(asset.clusterId!)}
                      className="text-[11px] font-semibold text-sky-700 hover:underline shrink-0"
                    >
                      Cluster
                    </button>
                  )}
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* District A vs B Comparison */}
      <section className="navy-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="w-4 h-4 text-sky-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              District-to-District Spatial Comparison
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <select
              aria-label="Comparison District A"
              value={compareDistrictA}
              onChange={(e) => setCompareDistrictA(e.target.value)}
              className="px-2.5 py-1.5 navy-input rounded-lg"
            >
              {data.districts.map((d) => (
                <option key={d.district} value={d.district}>
                  {d.district}
                </option>
              ))}
            </select>
            <span className="text-slate-500">vs.</span>
            <select
              aria-label="Comparison District B"
              value={compareDistrictB}
              onChange={(e) => setCompareDistrictB(e.target.value)}
              className="px-2.5 py-1.5 navy-input rounded-lg"
            >
              {data.districts.map((d) => (
                <option key={d.district} value={d.district}>
                  {d.district}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[metricA, metricB].map((m, i) =>
            m ? (
              <div
                key={`${m.district}-${i}`}
                className="neu-well rounded-xl p-4 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">
                    {m.district} ({m.region})
                  </span>
                  <span className="font-mono font-semibold text-sky-700">Z = {m.anomalyScore}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums">
                  <div>
                    <div className="text-slate-500">Total</div>
                    <div className="font-mono font-bold text-slate-900">{m.totalComplaints}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Repeat Rate</div>
                    <div className="font-mono font-bold text-rose-700">{m.repeatRate}%</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Clusters</div>
                    <div className="font-mono font-bold text-sky-700">{m.activeClusters}</div>
                  </div>
                </div>
                <div className="text-[11px] text-slate-600">
                  Top Department: <strong className="text-slate-900">{m.topDepartment}</strong>
                </div>
              </div>
            ) : null,
          )}
        </div>
      </section>

      <div className="text-[11px] text-slate-600 flex items-center gap-2 px-1">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>
          <Layers className="w-3 h-3 inline mr-1" />
          All geospatial layers aggregate district &amp; ward metrics only. Citizen PII is never plotted.
        </span>
        <Sparkles className="w-3 h-3 text-sky-600 ml-auto hidden sm:inline" />
      </div>
    </div>
  );
};
