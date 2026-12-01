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
}> = ({ selectedDistrict, districts, viewMode }) => {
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
    map.setZoom(6.2);
  }, [map, selectedDistrict, districts, viewMode]);

  return null;
};

interface DistrictMarkerProps {
  metric: DistrictHotspotMetric;
  isSelected: boolean;
  onSelect: (
    metric: DistrictHotspotMetric,
    marker: google.maps.marker.AdvancedMarkerElement | null,
  ) => void;
}

const DistrictMarkerItem: React.FC<DistrictMarkerProps> = ({
  metric,
  isSelected,
  onSelect,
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
        scale={isSelected ? 1.25 : 1.05}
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
}

const ProblemMarkerItem: React.FC<ProblemMarkerProps> = ({ problem, onSelect }) => {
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
        scale={0.95}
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
}> = ({
  districts,
  problemLocations,
  selectedDistrict,
  viewMode,
  onSelectDistrict,
  onInspectDistrictComplaints,
  onNavigateToCluster,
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
      <div className="h-[380px] w-full rounded-lg bg-slate-100/90 border border-slate-200 p-5 flex flex-col justify-between">
        <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
          Unable to load interactive Google Maps tiles. Verify your Maps API key or network access. Displaying spatial problem directory below.
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 overflow-y-auto mt-3">
          {districts.map((d) => (
            <button
              key={d.district}
              type="button"
              onClick={() =>
                onSelectDistrict(selectedDistrict === d.district ? 'All' : d.district)
              }
              className="text-left p-2.5 rounded-md bg-white border border-slate-200 hover:border-blue-400 transition-colors"
            >
              <div className="text-xs font-semibold text-slate-900">{d.district}</div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {d.totalComplaints} complaints &middot; {d.repeatRate}% repeat
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-[380px] w-full rounded-lg overflow-hidden border border-slate-200/80">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={MP_CENTER}
        defaultZoom={6.2}
        gestureHandling="greedy"
        style={{ width: '100%', height: '380px' }}
      >
        <MapCameraController
          selectedDistrict={selectedDistrict}
          districts={districts}
          viewMode={viewMode}
        />

        {viewMode === 'districts'
          ? districts.map((d) => (
              <DistrictMarkerItem
                key={d.district}
                metric={d}
                isSelected={selectedDistrict === d.district}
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
                  View in Explorer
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
}) => {
  const [viewMode, setViewMode] = useState<'problems' | 'districts'>('problems');
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const activeName =
    (selectedDistrict !== 'All' ? selectedDistrict : null) ||
    districts.slice().sort((a, b) => b.anomalyScore - a.anomalyScore)[0]?.district ||
    'Sehore';

  const activeMetric = districts.find((d) => d.district === activeName) || districts[0];

  return (
    <div className="glass-surface rounded-xl p-5 flex flex-col justify-between h-full gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Madhya Pradesh Live Geospatial Problem Map
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real Madhya Pradesh problem locations &amp; district hotspot clusters via Google Maps Platform
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('problems')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
              viewMode === 'problems'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Real Problem Pins ({problemLocations.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('districts')}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'districts'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            District Hotspots ({districts.length})
          </button>
        </div>
      </div>

      {/* Google Maps Viewport */}
      {apiKey ? (
        <APIProvider
          apiKey={apiKey}
          libraries={['marker']}
          language="en"
          region="IN"
        >
          <InnerGoogleMapCanvas
            districts={districts}
            problemLocations={problemLocations}
            selectedDistrict={selectedDistrict}
            viewMode={viewMode}
            onSelectDistrict={onSelectDistrict}
            onInspectDistrictComplaints={onInspectDistrictComplaints}
            onNavigateToCluster={onNavigateToCluster}
          />
        </APIProvider>
      ) : (
        <div className="h-[380px] w-full rounded-lg bg-slate-100/90 border border-slate-200 p-5 flex flex-col justify-center items-center text-center">
          <MapPin className="w-6 h-6 text-blue-700 mb-2" />
          <div className="text-sm font-semibold text-slate-900">
            Google Maps API key not detected
          </div>
          <p className="text-xs text-slate-600 mt-1 max-w-md">
            Configure <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> in Secrets to render interactive Madhya Pradesh satellite and street maps.
          </p>
        </div>
      )}

      {/* Selected District Summary Bar */}
      {activeMetric && (
        <div className="bg-white/75 border border-slate-200/80 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-700 shrink-0" />
              <span className="text-sm font-semibold text-slate-900">
                {activeMetric.district}
              </span>
              <span className="text-xs text-slate-500">
                &middot; {activeMetric.region} Region &middot; Primary: {activeMetric.topDepartment}
              </span>
            </div>
            <span
              className={`text-xs font-semibold ${SEVERITY_COLORS[activeMetric.severity].text}`}
            >
              {activeMetric.severity} Priority
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200/70">
            <div>
              <div className="text-[11px] text-slate-500">Complaints</div>
              <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                {activeMetric.totalComplaints}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Repeat Rate</div>
              <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                {activeMetric.repeatRate}% ({activeMetric.repeatComplaints})
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Active Clusters</div>
              <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                {activeMetric.activeClusters}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Peak Anomaly Z</div>
              <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums inline-flex items-center gap-1">
                {activeMetric.anomalyScore >= 1.8 && (
                  <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                )}
                {activeMetric.anomalyScore}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-red-600" aria-hidden="true" />
                Critical
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-600" aria-hidden="true" />
                High
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-700" aria-hidden="true" />
                Medium
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onSelectDistrict(
                    selectedDistrict === activeMetric.district
                      ? 'All'
                      : activeMetric.district,
                  )
                }
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                {selectedDistrict === activeMetric.district
                  ? 'Clear District Filter'
                  : `Filter Dashboard: ${activeMetric.district}`}
              </button>
              <button
                type="button"
                onClick={() => onInspectDistrictComplaints(activeMetric.district)}
                className="px-3 py-1.5 text-xs font-medium rounded-md bg-blue-700 text-white hover:bg-blue-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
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
