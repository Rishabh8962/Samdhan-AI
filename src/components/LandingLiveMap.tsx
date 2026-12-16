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
import { ArrowUpRight, Layers, MapPin, RotateCcw } from 'lucide-react';
import { useGoogleMapsKey } from '../hooks/useGoogleMapsKey';
import type {
  DistrictHotspotMetric,
  MapProblemLocation,
  SeverityLevel,
} from '../types';

interface LandingLiveMapProps {
  districts: DistrictHotspotMetric[];
  problemLocations: MapProblemLocation[];
  onOpenWorkspace: (module?: string) => void;
}

const MP_CENTER = { lat: 23.4733, lng: 77.9479 };

const SEVERITY_PIN_COLORS: Record<
  SeverityLevel,
  { bg: string; border: string; glyph: string }
> = {
  Critical: { bg: '#dc2626', border: '#991b1b', glyph: '#ffffff' },
  High: { bg: '#d97706', border: '#92400e', glyph: '#ffffff' },
  Medium: { bg: '#4338ca', border: '#312e81', glyph: '#ffffff' },
  Low: { bg: '#475569', border: '#334155', glyph: '#ffffff' },
};

const LandingCameraController: React.FC<{
  focusDistrict: string | null;
  districts: DistrictHotspotMetric[];
}> = ({ focusDistrict, districts }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (focusDistrict) {
      const target = districts.find((d) => d.district === focusDistrict);
      if (target) {
        map.panTo({ lat: target.lat, lng: target.lng });
        map.setZoom(8);
        return;
      }
    }
    map.panTo(MP_CENTER);
    map.setZoom(5.45);
  }, [map, focusDistrict, districts]);

  return null;
};

const LandingDistrictMarker: React.FC<{
  metric: DistrictHotspotMetric;
  isSelected: boolean;
  onSelect: (
    metric: DistrictHotspotMetric,
    anchor: google.maps.marker.AdvancedMarkerElement | null,
  ) => void;
}> = ({ metric, isSelected, onSelect }) => {
  const [markerRef, markerInstance] = useAdvancedMarkerRef();
  const palette = SEVERITY_PIN_COLORS[metric.severity];

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: metric.lat, lng: metric.lng }}
      title={`${metric.district}: ${metric.totalComplaints} complaints (${metric.repeatRate}% repeat)`}
      onClick={() => onSelect(metric, markerInstance)}
    >
      <Pin
        background={isSelected ? '#1e1b4b' : palette.bg}
        borderColor={isSelected ? '#ffffff' : palette.border}
        glyphColor={palette.glyph}
        glyphText={String(metric.totalComplaints)}
        scale={isSelected ? 0.96 : 0.78}
      />
    </AdvancedMarker>
  );
};

const LandingProblemMarker: React.FC<{
  problem: MapProblemLocation;
  onSelect: (
    problem: MapProblemLocation,
    anchor: google.maps.marker.AdvancedMarkerElement | null,
  ) => void;
}> = ({ problem, onSelect }) => {
  const [markerRef, markerInstance] = useAdvancedMarkerRef();
  const palette = SEVERITY_PIN_COLORS[problem.severity];

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: problem.lat, lng: problem.lng }}
      title={`${problem.helplineRef} — ${problem.title} (${problem.district})`}
      onClick={() => onSelect(problem, markerInstance)}
    >
      <Pin
        background={palette.bg}
        borderColor={palette.border}
        glyphColor={palette.glyph}
        glyphText={problem.isRepeat ? 'R' : '!'}
        scale={0.76}
      />
    </AdvancedMarker>
  );
};

const InnerLandingMapCanvas: React.FC<{
  districts: DistrictHotspotMetric[];
  problemLocations: MapProblemLocation[];
  viewMode: 'districts' | 'problems';
  focusDistrict: string | null;
  onFocusDistrict: (district: string | null) => void;
  onOpenWorkspace: (module?: string) => void;
}> = ({
  districts,
  problemLocations,
  viewMode,
  focusDistrict,
  onFocusDistrict,
  onOpenWorkspace,
}) => {
  const status = useApiLoadingStatus();
  const [districtInfo, setDistrictInfo] = useState<{
    metric: DistrictHotspotMetric;
    anchor: google.maps.marker.AdvancedMarkerElement | null;
  } | null>(null);
  const [problemInfo, setProblemInfo] = useState<{
    problem: MapProblemLocation;
    anchor: google.maps.marker.AdvancedMarkerElement | null;
  } | null>(null);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="h-[212px] w-full rounded-xl neu-well p-3 flex flex-col justify-between">
        <div>
          <div className="text-[11px] font-semibold text-slate-800">
            Live district density overview (map tiles blocked or offline)
          </div>
          <div className="text-[10px] text-amber-800 mt-0.5">
            Allow this domain in Google Cloud API key HTTP referrers and verify Maps JavaScript API is enabled.
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 overflow-y-auto mt-2">
          {districts.slice(0, 6).map((d) => (
            <button
              key={d.district}
              type="button"
              onClick={() => onOpenWorkspace('command-center')}
              className="text-left px-2.5 py-1.5 rounded-lg neu-btn hover:border-sky-400 transition-colors"
            >
              <div className="text-[11px] font-semibold text-slate-900">{d.district}</div>
              <div className="text-[10px] text-slate-500 tabular-nums">
                {d.totalComplaints} cases · {d.repeatRate}% repeat
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="landing-live-map"
      className="relative h-[212px] w-full rounded-xl overflow-hidden border border-white/80 shadow-inner bg-[#DCE4F0]"
    >
      <GoogleMap
        mapId="DEMO_MAP_ID"
        colorScheme="LIGHT"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={MP_CENTER}
        defaultZoom={5.45}
        gestureHandling="cooperative"
        disableDefaultUI
        style={{ width: '100%', height: '212px' }}
      >
        <LandingCameraController focusDistrict={focusDistrict} districts={districts} />

        {viewMode === 'districts'
          ? districts.map((d) => (
              <LandingDistrictMarker
                key={d.district}
                metric={d}
                isSelected={focusDistrict === d.district}
                onSelect={(metric, anchor) => {
                  setProblemInfo(null);
                  onFocusDistrict(metric.district);
                  setDistrictInfo({ metric, anchor });
                }}
              />
            ))
          : problemLocations.map((p) => (
              <LandingProblemMarker
                key={p.id}
                problem={p}
                onSelect={(problem, anchor) => {
                  setDistrictInfo(null);
                  setProblemInfo({ problem, anchor });
                }}
              />
            ))}

        {districtInfo && districtInfo.anchor && (
          <InfoWindow
            anchor={districtInfo.anchor}
            maxWidth={220}
            onCloseClick={() => setDistrictInfo(null)}
          >
            <div className="p-0.5 text-slate-900 space-y-1">
              <div className="text-xs font-bold">
                {districtInfo.metric.district} · {districtInfo.metric.severity}
              </div>
              <div className="text-[11px] text-slate-600">
                {districtInfo.metric.topDepartment}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-800">
                {districtInfo.metric.totalComplaints} cases · {districtInfo.metric.repeatRate}% repeat
              </div>
              <button
                type="button"
                onClick={() => onOpenWorkspace('command-center')}
                className="mt-1 inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-[#0F2442] text-white rounded hover:bg-[#173660]"
              >
                Open Command Center
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </InfoWindow>
        )}

        {problemInfo && problemInfo.anchor && (
          <InfoWindow
            anchor={problemInfo.anchor}
            maxWidth={230}
            onCloseClick={() => setProblemInfo(null)}
          >
            <div className="p-0.5 text-slate-900 space-y-1">
              <div className="text-[10px] font-mono text-slate-500">
                {problemInfo.problem.helplineRef} · {problemInfo.problem.severity}
              </div>
              <div className="text-xs font-bold leading-snug">
                {problemInfo.problem.title}, {problemInfo.problem.district}
              </div>
              <div className="text-[11px] text-blue-800 font-medium">
                {problemInfo.problem.department}
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenWorkspace(problemInfo.problem.clusterId ? 'clusters' : 'complaints')
                }
                className="mt-1 inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-[#0F2442] text-white rounded hover:bg-[#173660]"
              >
                Inspect in Workspace
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
};

export const LandingLiveMap: React.FC<LandingLiveMapProps> = ({
  districts,
  problemLocations,
  onOpenWorkspace,
}) => {
  const [viewMode, setViewMode] = useState<'districts' | 'problems'>('districts');
  const [focusDistrict, setFocusDistrict] = useState<string | null>(null);
  const { apiKey, loading: keyLoading } = useGoogleMapsKey();

  const topDistrict =
    (focusDistrict ? districts.find((d) => d.district === focusDistrict) : null) ||
    districts.slice().sort((a, b) => b.anomalyScore - a.anomalyScore)[0];

  return (
    <div className="navy-glass rounded-xl p-2.5 flex flex-col justify-between gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <span className="text-[11px] font-semibold text-slate-900 truncate">
            MP Live Hotspot Map
          </span>
        </div>

        <div className="flex items-center gap-1 p-0.5 neu-well rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('districts')}
            className={`px-2 py-0.5 text-[10px] font-semibold rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'districts'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Districts ({districts.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('problems')}
            className={`px-2 py-0.5 text-[10px] font-semibold rounded-md transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
              viewMode === 'problems'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-2.5 h-2.5" />
            Pins ({problemLocations.length})
          </button>
        </div>
      </div>

      {apiKey ? (
        <APIProvider
          apiKey={apiKey}
          libraries={['marker']}
          language="en"
          region="IN"
        >
          <InnerLandingMapCanvas
            districts={districts}
            problemLocations={problemLocations}
            viewMode={viewMode}
            focusDistrict={focusDistrict}
            onFocusDistrict={setFocusDistrict}
            onOpenWorkspace={onOpenWorkspace}
          />
        </APIProvider>
      ) : keyLoading ? (
        <div className="h-[212px] w-full rounded-xl neu-well p-3 flex flex-col items-center justify-center text-center">
          <MapPin className="w-5 h-5 text-sky-600 mb-1 animate-pulse" />
          <div className="text-xs font-semibold text-slate-900">
            Loading MP Geospatial Map...
          </div>
        </div>
      ) : (
        <div className="h-[212px] w-full rounded-xl neu-well p-3 flex flex-col items-center justify-center text-center">
          <MapPin className="w-5 h-5 text-sky-600 mb-1" />
          <div className="text-xs font-semibold text-slate-900">
            Interactive MP Geospatial Map
          </div>
          <p className="text-[10px] text-slate-600 mt-0.5 max-w-[250px]">
            Set <code className="font-mono text-sky-700">VITE_GOOGLE_MAPS_API_KEY</code> in deployment environment variables and redeploy to display live Google Maps pins.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-600 px-0.5">
        {topDistrict ? (
          <span className="truncate">
            <strong className="text-slate-900">{topDistrict.district}</strong> ·{' '}
            {topDistrict.repeatRate}% repeat ({topDistrict.severity})
          </span>
        ) : (
          <span>Loading MP district coordinates...</span>
        )}
        {focusDistrict && (
          <button
            type="button"
            onClick={() => setFocusDistrict(null)}
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            Reset
          </button>
        )}
      </div>
    </div>
  );
};
