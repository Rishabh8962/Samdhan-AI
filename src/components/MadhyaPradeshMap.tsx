/// <reference types="google.maps" />
import React, { useEffect, useState } from 'react';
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
import { AlertTriangle, ArrowUpRight, Layers, MapPin } from 'lucide-react';
import type {
  DistrictHotspotMetric,
  MapProblemLocation,
  SeverityLevel,
} from '../types';

interface MadhyaPradeshMapProps {
  districts: DistrictHotspotMetric[];
  problemLocations: MapProblemLocation[];
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  onInspectDistrictComplaints: (district: string) => void;
  onNavigateToCluster?: (clusterId: string) => void;
  compact?: boolean;
  heightPx?: number;
}

const MP_CENTER = { lat: 23.4733, lng: 77.9479 };

const SEVERITY_COLORS: Record<
  SeverityLevel,
  { bg: string; border: string; glyph: string; text: string }
> = {
  Critical: { bg: '#dc2626', border: '#991b1b', glyph: '#ffffff', text: 'text-red-700' },
  High: { bg: '#d97706', border: '#92400e', glyph: '#ffffff', text: 'text-amber-700' },
  Medium: { bg: '#1d4ed8', border: '#1e3a8a', glyph: '#ffffff', text: 'text-blue-700' },
  Low: { bg: '#475569', border: '#334155', glyph: '#ffffff', text: 'text-slate-600' },
};

const MapCameraController: React.FC<{
  selectedDistrict: string;
  districts: DistrictHotspotMetric[];
  viewMode: 'problems' | 'districts';
  compact?: boolean;
}> = ({ selectedDistrict, districts, viewMode, compact }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (selectedDistrict !== 'All') {
      const target = districts.find((d) => d.district === selectedDistrict);
      if (target) {
        map.panTo({ lat: target.lat, lng: target.lng });
        map.setZoom(viewMode === 'problems' ? 10 : 8.5);
        return;
      }
    }
    map.panTo(MP_CENTER);
    map.setZoom(compact ? 5.7 : 6.2);
  }, [map, selectedDistrict, districts, viewMode, compact]);

  return null;
};

interface DistrictMarkerProps {
  metric: DistrictHotspotMetric;
  isSelected: boolean;
  onSelect: (
    metric: DistrictHotspotMetric,
    marker: google.maps.marker.AdvancedMarkerElement | null,
  ) => void;
  compact?: boolean;
}

const DistrictMarkerItem: React.FC<DistrictMarkerProps> = ({
  metric,
  isSelected,
  onSelect,
  compact,
}) => {
  const [markerRef, markerInstance] = useAdvancedMarkerRef();
  const palette = SEVERITY_COLORS[metric.severity];

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: metric.lat, lng: metric.lng }}
      title={`${metric.district}: ${metric.totalComplaints} complaints (${metric.repeatRate}% repeat)`}
      onClick={() => onSelect(metric, markerInstance)}
    >
      <Pin
        background={isSelected ? '#0f172a' : palette.bg}
        borderColor={isSelected ? '#ffffff' : palette.border}
        glyphColor={palette.glyph}
        glyphText={String(metric.totalComplaints)}
        scale={compact ? 0.85 : isSelected ? 1.25 : 1.05}
      />
    </AdvancedMarker>
  );
};

interface ProblemMarkerProps {
  problem: MapProblemLocation;
  onSelect: (
    problem: MapProblemLocation,
    marker: google.maps.marker.AdvancedMarkerElement | null,
  ) => void;
  compact?: boolean;
}

const ProblemMarkerItem: React.FC<ProblemMarkerProps> = ({ problem, onSelect, compact }) => {
  const [markerRef, markerInstance] = useAdvancedMarkerRef();
  const palette = SEVERITY_COLORS[problem.severity];

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: problem.lat, lng: problem.lng }}
      title={`${problem.helplineRef} — ${problem.title} (${problem.department})`}
      onClick={() => onSelect(problem, markerInstance)}
    >
      <Pin
        background={palette.bg}
        borderColor={palette.border}
        glyphColor={palette.glyph}
        glyphText={problem.isRepeat ? 'R' : '!'}
        scale={compact ? 0.8 : 0.95}
      />
    </AdvancedMarker>
  );
};

const InnerGoogleMapCanvas: React.FC<{
  districts: DistrictHotspotMetric[];
  problemLocations: MapProblemLocation[];
  selectedDistrict: string;
  viewMode: 'problems' | 'districts';
  onSelectDistrict: (district: string) => void;
  onInspectDistrictComplaints: (district: string) => void;
  onNavigateToCluster?: (clusterId: string) => void;
  compact?: boolean;
  heightPx: number;
}> = ({
  districts,
  problemLocations,
  selectedDistrict,
  viewMode,
  onSelectDistrict,
  onInspectDistrictComplaints,
  onNavigateToCluster,
  compact = false,
  heightPx,
}) => {
  const status = useApiLoadingStatus();
  const [activeDistrictInfo, setActiveDistrictInfo] = useState<{
    metric: DistrictHotspotMetric;
    anchor: google.maps.marker.AdvancedMarkerElement | null;
  } | null>(null);

  const [activeProblemInfo, setActiveProblemInfo] = useState<{
    problem: MapProblemLocation;
    anchor: google.maps.marker.AdvancedMarkerElement | null;
  } | null>(null);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div
        style={{ height: `${heightPx}px` }}
        className="w-full rounded-xl bg-[#0B1528] border border-slate-700/80 p-4 flex flex-col justify-between overflow-hidden"
      >
        <div className="text-xs text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-md px-3 py-2">
          Interactive Google Maps tiles unavailable. Showing spatial district problem directory.
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto mt-2">
          {districts.map((d) => (
            <button
              key={d.district}
              type="button"
              onClick={() =>
                onSelectDistrict(selectedDistrict === d.district ? 'All' : d.district)
              }
              className="text-left p-2 rounded-md bg-[#111E35] border border-slate-700 hover:border-sky-400 transition-colors"
            >
              <div className="text-xs font-semibold text-slate-100">{d.district}</div>
              <div className="text-[11px] text-slate-400 tabular-nums">
                {d.totalComplaints} cases &middot; {d.repeatRate}% repeat
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{ height: `${heightPx}px` }}
      className="relative w-full rounded-xl overflow-hidden border border-slate-700/80 bg-[#060D1A]"
    >
      <GoogleMap
        mapId="DEMO_MAP_ID"
        colorScheme="DARK"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={MP_CENTER}
        defaultZoom={compact ? 5.7 : 6.2}
        disableDefaultUI={compact}
        zoomControl={!compact}
        gestureHandling="greedy"
        style={{ width: '100%', height: `${heightPx}px` }}
      >
        <MapCameraController
          selectedDistrict={selectedDistrict}
          districts={districts}
          viewMode={viewMode}
          compact={compact}
        />

        {viewMode === 'districts'
          ? districts.map((d) => (
              <DistrictMarkerItem
                key={d.district}
                metric={d}
                isSelected={selectedDistrict === d.district}
                compact={compact}
                onSelect={(metric, anchor) => {
                  setActiveProblemInfo(null);
                  setActiveDistrictInfo({ metric, anchor });
                }}
              />
            ))
          : problemLocations.map((p) => (
              <ProblemMarkerItem
                key={p.id}
                problem={p}
                compact={compact}
                onSelect={(problem, anchor) => {
                  setActiveDistrictInfo(null);
                  setActiveProblemInfo({ problem, anchor });
                }}
              />
            ))}

        {activeDistrictInfo && activeDistrictInfo.anchor && (
          <InfoWindow
            anchor={activeDistrictInfo.anchor}
            maxWidth={270}
            onCloseClick={() => setActiveDistrictInfo(null)}
          >
            <div className="p-1 text-slate-900 space-y-1.5">
              <div className="text-xs font-bold">
                {activeDistrictInfo.metric.district} ({activeDistrictInfo.metric.region})
              </div>
              <div className="text-[11px] text-slate-600">
                {activeDistrictInfo.metric.topDepartment}
              </div>
              <div className="text-xs font-mono tabular-nums">
                {activeDistrictInfo.metric.totalComplaints} grievances &middot;{' '}
                {activeDistrictInfo.metric.repeatRate}% repeat &middot; Z=
                {activeDistrictInfo.metric.anomalyScore}
              </div>
              <div className="pt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => onSelectDistrict(activeDistrictInfo.metric.district)}
                  className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 rounded text-slate-800"
                >
                  Filter District
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onInspectDistrictComplaints(activeDistrictInfo.metric.district)
                  }
                  className="px-2 py-1 text-[11px] font-medium bg-blue-700 hover:bg-blue-800 rounded text-white"
                >
                  Inspect List
                </button>
              </div>
            </div>
          </InfoWindow>
        )}

        {activeProblemInfo && activeProblemInfo.anchor && (
          <InfoWindow
            anchor={activeProblemInfo.anchor}
            maxWidth={290}
            onCloseClick={() => setActiveProblemInfo(null)}
          >
            <div className="p-1 text-slate-900 space-y-1.5">
              <div className="text-[11px] font-mono text-slate-500">
                {activeProblemInfo.problem.helplineRef} &middot;{' '}
                {activeProblemInfo.problem.severity}
              </div>
              <div className="text-xs font-bold leading-snug">
                {activeProblemInfo.problem.title}, {activeProblemInfo.problem.district}
              </div>
              <div className="text-[11px] text-blue-800 font-medium">
                {activeProblemInfo.problem.department} &middot;{' '}
                {activeProblemInfo.problem.category}
              </div>
              <p className="text-[11px] text-slate-700 leading-relaxed">
                {activeProblemInfo.problem.summary}
              </p>
              <div className="pt-1 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onInspectDistrictComplaints(activeProblemInfo.problem.district)
                  }
                  className="px-2 py-1 text-[11px] font-medium bg-blue-700 hover:bg-blue-800 rounded text-white"
                >
                  {compact ? 'Explore in Demo' : 'View in Explorer'}
                </button>
                {activeProblemInfo.problem.clusterId && onNavigateToCluster && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateToCluster(activeProblemInfo.problem.clusterId!)
                    }
                    className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 rounded text-slate-800"
                  >
                    Open Cluster
                  </button>
                )}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
};

export const MadhyaPradeshMap: React.FC<MadhyaPradeshMapProps> = ({
  districts,
  problemLocations,
  selectedDistrict,
  onSelectDistrict,
  onInspectDistrictComplaints,
  onNavigateToCluster,
  compact = false,
  heightPx,
}) => {
  const [viewMode, setViewMode] = useState<'problems' | 'districts'>('problems');
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const resolvedHeight = heightPx ?? (compact ? 226 : 380);

  const activeName =
    (selectedDistrict !== 'All' ? selectedDistrict : null) ||
    districts.slice().sort((a, b) => b.anomalyScore - a.anomalyScore)[0]?.district ||
    'Sehore';

  const activeMetric = districts.find((d) => d.district === activeName) || districts[0];

  if (compact) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-200 whitespace-nowrap">
            Live MP Map ({problemLocations.length} pins)
          </span>
          <div className="flex items-center gap-1 p-0.5 bg-[#0B1528] border border-slate-700 rounded-lg text-[10px]">
            <button
              type="button"
              onClick={() => setViewMode('problems')}
              className={`px-2.5 py-0.5 rounded-md font-medium transition-colors whitespace-nowrap ${
                viewMode === 'problems'
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Problem Pins
            </button>
            <button
              type="button"
              onClick={() => setViewMode('districts')}
              className={`px-2.5 py-0.5 rounded-md font-medium transition-colors whitespace-nowrap ${
                viewMode === 'districts'
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Districts
            </button>
          </div>
        </div>
        {apiKey ? (
          <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="IN">
            <InnerGoogleMapCanvas
              districts={districts}
              problemLocations={problemLocations}
              selectedDistrict={selectedDistrict}
              viewMode={viewMode}
              onSelectDistrict={onSelectDistrict}
              onInspectDistrictComplaints={onInspectDistrictComplaints}
              onNavigateToCluster={onNavigateToCluster}
              compact
              heightPx={resolvedHeight}
            />
          </APIProvider>
        ) : (
          <div
            style={{ height: `${resolvedHeight}px` }}
            className="w-full rounded-xl bg-[#0B1528] border border-slate-700 p-4 flex flex-col justify-center items-center text-center"
          >
            <MapPin className="w-5 h-5 text-sky-400 mb-1" />
            <div className="text-xs font-semibold text-slate-100">Google Maps Preview</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Configure VITE_GOOGLE_MAPS_API_KEY to enable live map tiles
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="navy-glass rounded-2xl p-5 flex flex-col justify-between h-full gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Madhya Pradesh Live Geospatial Problem Map
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Synthetic district problem pins &amp; hotspot clusters via Google Maps Platform (zero citizen PII)
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0B1528] border border-slate-700/80 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('problems')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
              viewMode === 'problems'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Problem Pins ({problemLocations.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('districts')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'districts'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            District Hotspots ({districts.length})
          </button>
        </div>
      </div>

      {/* Google Maps Viewport */}
      {apiKey ? (
        <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="IN">
          <InnerGoogleMapCanvas
            districts={districts}
            problemLocations={problemLocations}
            selectedDistrict={selectedDistrict}
            viewMode={viewMode}
            onSelectDistrict={onSelectDistrict}
            onInspectDistrictComplaints={onInspectDistrictComplaints}
            onNavigateToCluster={onNavigateToCluster}
            heightPx={resolvedHeight}
          />
        </APIProvider>
      ) : (
        <div
          style={{ height: `${resolvedHeight}px` }}
          className="w-full rounded-xl bg-[#0B1528] border border-slate-700 p-5 flex flex-col justify-center items-center text-center"
        >
          <MapPin className="w-6 h-6 text-sky-400 mb-2" />
          <div className="text-sm font-semibold text-slate-100">
            Google Maps API key not detected
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-md">
            Configure <code className="font-mono text-sky-300">VITE_GOOGLE_MAPS_API_KEY</code> in Secrets to render interactive Madhya Pradesh maps.
          </p>
        </div>
      )}

      {/* Selected District Summary Bar */}
      {activeMetric && (
        <div className="bg-[#0B1528]/90 border border-slate-700/80 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-100">
                {activeMetric.district}
              </span>
              <span className="text-xs text-slate-400">
                &middot; {activeMetric.region} Region &middot; Primary: {activeMetric.topDepartment}
              </span>
            </div>
            <span
              className={`text-xs font-semibold ${
                activeMetric.severity === 'Critical'
                  ? 'text-red-400'
                  : activeMetric.severity === 'High'
                    ? 'text-amber-300'
                    : 'text-sky-300'
              }`}
            >
              {activeMetric.severity} Priority
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-800">
            <div>
              <div className="text-[11px] text-slate-400">Complaints</div>
              <div className="text-sm font-mono font-semibold text-slate-100 tabular-nums">
                {activeMetric.totalComplaints}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Repeat Rate</div>
              <div className="text-sm font-mono font-semibold text-slate-100 tabular-nums">
                {activeMetric.repeatRate}% ({activeMetric.repeatComplaints})
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Active Clusters</div>
              <div className="text-sm font-mono font-semibold text-slate-100 tabular-nums">
                {activeMetric.activeClusters}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Peak Anomaly Z</div>
              <div className="text-sm font-mono font-semibold text-slate-100 tabular-nums inline-flex items-center gap-1">
                {activeMetric.anomalyScore >= 1.8 && (
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                )}
                {activeMetric.anomalyScore}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="font-semibold text-red-400">Critical</span>
              <span aria-hidden="true">&middot;</span>
              <span className="font-semibold text-amber-300">High</span>
              <span aria-hidden="true">&middot;</span>
              <span className="font-semibold text-sky-300">Medium</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onSelectDistrict(
                    selectedDistrict === activeMetric.district ? 'All' : activeMetric.district,
                  )
                }
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-600 bg-slate-800/80 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                {selectedDistrict === activeMetric.district
                  ? 'Clear District Filter'
                  : `Filter Dashboard: ${activeMetric.district}`}
              </button>
              <button
                type="button"
                onClick={() => onInspectDistrictComplaints(activeMetric.district)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-500 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                Inspect District Grievances
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
