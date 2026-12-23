import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Image, ImageViewer, Skeleton } from 'tdesign-react';

import { CloseIcon } from 'tdesign-icons-react';
import useSWR from 'swr';
import PageState from '@/layouts/PageState';
import useAlbums, { AlbumNode } from '@/requests/query-albums';
import fetchJson from '@/requests/fetch-json';
import RootContext from '@/layouts/rootContext';
import { ELang } from '@/hooks/useLang';
import { EThemes } from '@/hooks/useMode';
import type { TripRecord } from './trips';
import styles from './index.module.css';

const HOME: [number, number] = [22.5431, 114.0579];
const INITIAL_FOCUS: [number, number] = [35, 105];
const EARTH_RADIUS = 2;

function pointOnEarth([lat, lng]: [number, number], radius = EARTH_RADIUS): THREE.Vector3 {
  const latitude = THREE.MathUtils.degToRad(lat);
  const longitude = THREE.MathUtils.degToRad(lng);
  return new THREE.Vector3(
    radius * Math.cos(latitude) * Math.cos(longitude),
    radius * Math.sin(latitude),
    -radius * Math.cos(latitude) * Math.sin(longitude),
  );
}

function northUpOrientation(coordinates: [number, number]): THREE.Quaternion {
  const forward = pointOnEarth(coordinates).normalize();
  const north = new THREE.Vector3(0, 1, 0).sub(forward.clone().multiplyScalar(forward.y)).normalize();
  const right = north.clone().cross(forward).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, north, forward)).invert();
}

interface GlobeState {
  group: THREE.Group;
  targetQuaternion: THREE.Quaternion | null;
  targetDistance: number | null;
  pins: THREE.Mesh[];
  arcs: THREE.Line[];
  controls: OrbitControls;
}

const GEOCODING_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';

function findAlbum(nodes: AlbumNode[], name: string): AlbumNode | undefined {
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    if (node.name.toLowerCase() === name.toLowerCase()) return node;
    const nested = node.children ? findAlbum(node.children, name) : undefined;
    if (nested) return nested;
  }
  return undefined;
}

function recordsFromTravelAlbum(nodes: AlbumNode[]): TripRecord[] {
  const travel = nodes.find((node) => node.type === 'directory' && node.name.toLowerCase() === 'travel');
  if (!travel?.children) return [];

  return travel.children
    .map((album): TripRecord | null => {
      const match = album.name.match(/^(\d{4})\.(\d{2})-(.+)$/);
      if (!match || album.type !== 'directory') return null;
      const [, year, month, rawDestination] = match;
      const destination = rawDestination.charAt(0).toUpperCase() + rawDestination.slice(1);
      return {
        date: `${year}-${month}-01`,
        destination,
        country: '',
        coordinates: null,
        album: album.name,
      };
    })
    .filter((record): record is TripRecord => record !== null)
    .sort((first, second) => second.date.localeCompare(first.date));
}

interface GeocodingResult {
  latitude?: number;
  longitude?: number;
  country?: string;
}

async function geocodeDestination(record: TripRecord): Promise<TripRecord> {
  try {
    const query = new URLSearchParams({ name: record.destination, count: '1', language: 'en', format: 'json' });
    const data = (await fetchJson(`${GEOCODING_ENDPOINT}?${query.toString()}`)) as { results?: GeocodingResult[] };
    const location = data.results?.[0];
    if (typeof location?.latitude !== 'number' || typeof location.longitude !== 'number') return record;
    return {
      ...record,
      country: location.country || '',
      coordinates: [location.latitude, location.longitude],
    };
  } catch {
    return record;
  }
}

const TripGlobe = ({
  active,
  dark,
  records,
  focusVersion,
  resetVersion,
  onSelect,
}: {
  active: number | null;
  dark: boolean;
  records: TripRecord[];
  focusVersion: number;
  resetVersion: number;
  onSelect: (index: number) => void;
}) => {
  const { currentLang } = useContext(RootContext);
  const [unavailable, setUnavailable] = useState(false);
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<GlobeState | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const scene = new THREE.Scene();
    const sceneActive = activeRef.current;
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 0.15, 7.4);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setUnavailable(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 4.6;
    controls.maxDistance = 10;
    controls.rotateSpeed = 0.45;
    controls.zoomSpeed = 0.65;
    controls.autoRotate = sceneActive === null && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    controls.autoRotateSpeed = 0.28;

    const textureLoader = new THREE.TextureLoader();
    const dayMap = textureLoader.load('/textures/earth/day.jpg');
    const normalMap = textureLoader.load('/textures/earth/normal.jpg');
    const specularMap = textureLoader.load('/textures/earth/specular.jpg');
    const cloudsMap = textureLoader.load('/textures/earth/clouds.png');
    const textures = [dayMap, normalMap, specularMap, cloudsMap];
    for (let textureIndex = 0; textureIndex < textures.length; textureIndex += 1) {
      const loadedTexture = textures[textureIndex];
      loadedTexture.colorSpace =
        loadedTexture === normalMap || loadedTexture === specularMap ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      loadedTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    }

    const earthGroup = new THREE.Group();
    const initialCoordinates = sceneActive === null ? null : records[sceneActive]?.coordinates;
    earthGroup.quaternion.copy(northUpOrientation(initialCoordinates || INITIAL_FOCUS));
    scene.add(earthGroup);

    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS, 96, 96),
      new THREE.MeshPhongMaterial({
        map: dayMap,
        normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        specularMap,
        specular: new THREE.Color(0x5e7388),
        shininess: 18,
      }),
    );
    earthGroup.add(earth);

    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS * 1.008, 96, 96),
      new THREE.MeshPhongMaterial({ map: cloudsMap, transparent: true, opacity: 0.6, depthWrite: false }),
    );
    earthGroup.add(clouds);

    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS * 1.022, 96, 96),
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.BackSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vPosition;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
            vPosition = viewPosition.xyz;
            gl_Position = projectionMatrix * viewPosition;
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          varying vec3 vPosition;
          void main() {
            vec3 viewDirection = normalize(-vPosition);
            float rim = pow(1.0 - max(dot(vNormal, viewDirection), 0.0), 3.1);
            gl_FragColor = vec4(0.12, 0.38, 0.92, rim * 0.28);
          }
        `,
      }),
    );
    earthGroup.add(atmosphere);

    const sun = new THREE.DirectionalLight(0xffffff, 4.2);
    sun.position.set(-4, 2.5, 5);
    scene.add(sun);
    scene.add(new THREE.HemisphereLight(dark ? 0x496ca0 : 0xbad8ed, dark ? 0x02040a : 0x637c91, dark ? 0.3 : 0.52));

    const starGeometry = new THREE.BufferGeometry();
    const starPositions = new Float32Array(1500 * 3);
    for (let i = 0; i < 1500; i += 1) {
      const radius = 18 + Math.random() * 30;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = radius * Math.cos(phi);
      starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    scene.add(
      new THREE.Points(
        starGeometry,
        new THREE.PointsMaterial({
          color: dark ? 0xffffff : 0x71859a,
          size: dark ? 0.025 : 0.018,
          transparent: true,
          opacity: dark ? 0.72 : 0.24,
        }),
      ),
    );

    const pins: THREE.Mesh[] = [];
    const arcs: THREE.Line[] = [];
    const origin = pointOnEarth(HOME, EARTH_RADIUS * 1.016);
    records.forEach((trip, index) => {
      if (!trip.coordinates) return;
      const destination = pointOnEarth(trip.coordinates, EARTH_RADIUS * 1.018);
      const distance = origin.distanceTo(destination);
      const midpoint = origin
        .clone()
        .add(destination)
        .multiplyScalar(0.5)
        .normalize()
        .multiplyScalar(EARTH_RADIUS + 0.18 + distance * 0.15);
      const curve = new THREE.QuadraticBezierCurve3(origin, midpoint, destination);
      const arc = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(72)),
        new THREE.LineBasicMaterial({
          color: 0xffbf36,
          transparent: true,
          opacity: index === sceneActive ? 0.95 : 0.28,
        }),
      );
      earthGroup.add(arc);
      arc.userData.index = index;
      arcs.push(arc);

      const pin = new THREE.Mesh(
        new THREE.SphereGeometry(index === sceneActive ? 0.04 : 0.025, 20, 20),
        new THREE.MeshBasicMaterial({ color: index === sceneActive ? 0xffffff : 0xffbe32 }),
      );
      pin.position.copy(destination);
      pin.userData.index = index;
      earthGroup.add(pin);
      pins.push(pin);

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.04, 0.058, 32),
        new THREE.MeshBasicMaterial({
          color: 0xffbe32,
          transparent: true,
          opacity: 0.8,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      halo.position.copy(destination.clone().multiplyScalar(1.003));
      halo.lookAt(destination.clone().multiplyScalar(2));
      earthGroup.add(halo);
    });

    stateRef.current = { group: earthGroup, targetQuaternion: null, targetDistance: null, pins, arcs, controls };

    const raycaster = new THREE.Raycaster();
    raycaster.params.Points.threshold = 0.1;
    const pointer = new THREE.Vector2();
    let pointerStart = { x: 0, y: 0 };
    const onPointerDown = (event: PointerEvent) => {
      pointerStart = { x: event.clientX, y: event.clientY };
      controls.autoRotate = false;
      if (stateRef.current) {
        stateRef.current.targetQuaternion = null;
        stateRef.current.targetDistance = null;
      }
    };
    const onPointerUp = (event: PointerEvent) => {
      if (Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 5) return;
      const bounds = renderer.domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects([...pins, earth])[0];
      if (hit && hit.object !== earth) onSelectRef.current(hit.object.userData.index);
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resize = () => {
      const { clientWidth, clientHeight } = mount;
      renderer.setSize(clientWidth, clientHeight);
      camera.aspect = clientWidth / clientHeight;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();

    let frame = 0;
    const animate = (time = 0) => {
      frame = requestAnimationFrame(animate);
      const elapsed = time / 1000;
      clouds.rotation.y = elapsed * 0.006;
      pins.forEach((pin) => {
        const pulse = pin.userData.index === activeRef.current ? 1 + Math.sin(elapsed * 4) * 0.18 : 1;
        pin.scale.setScalar(pulse);
      });
      if (stateRef.current?.targetQuaternion) {
        earthGroup.quaternion.slerp(stateRef.current.targetQuaternion, 0.045);
        if (earthGroup.quaternion.angleTo(stateRef.current.targetQuaternion) < 0.004)
          stateRef.current.targetQuaternion = null;
      }
      if (stateRef.current?.targetDistance) {
        const currentDistance = camera.position.length();
        const nextDistance = THREE.MathUtils.lerp(currentDistance, stateRef.current.targetDistance, 0.055);
        camera.position.setLength(nextDistance);
        if (Math.abs(nextDistance - stateRef.current.targetDistance) < 0.01) stateRef.current.targetDistance = null;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.dispose();
      scene.traverse((object) => {
        const disposable = object as THREE.Mesh;
        disposable.geometry?.dispose();
        const { material } = disposable;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material?.dispose();
      });
      textures.forEach((loadedTexture) => loadedTexture.dispose());
      mount.removeChild(renderer.domElement);
      stateRef.current = null;
    };
  }, [dark, records]);

  useEffect(() => {
    const globeState = stateRef.current;
    if (!globeState) return;
    globeState.pins.forEach((pin) => {
      const material = pin.material as THREE.MeshBasicMaterial;
      material.color.set(pin.userData.index === active ? 0xffffff : 0xffbe32);
    });
    globeState.arcs.forEach((arc) => {
      const material = arc.material as THREE.LineBasicMaterial;
      material.opacity = arc.userData.index === active ? 0.95 : 0.22;
    });
    if (active === null || !records[active]?.coordinates) return;
    globeState.controls.reset();
    globeState.targetQuaternion = northUpOrientation(records[active].coordinates);
    globeState.targetDistance = 6.8;
    globeState.controls.autoRotate = false;
  }, [active, focusVersion, records, dark]);

  useEffect(() => {
    if (resetVersion === 0) return;
    const globeState = stateRef.current;
    if (!globeState) return;
    globeState.controls.reset();
    globeState.targetQuaternion = northUpOrientation(INITIAL_FOCUS);
    globeState.targetDistance = 7.4;
    globeState.controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, [resetVersion]);

  if (unavailable) return <div className={styles.noGlobe}>{currentLang.destinations.noGlobe}</div>;
  return (
    <>
      <div className={styles.globe} ref={mountRef} aria-label={currentLang.destinations.globe} />
      <div className={styles.controls}>
        <span>{currentLang.destinations.rotate}</span>
        <i />
        <span>{currentLang.destinations.zoom}</span>
      </div>
    </>
  );
};

export default () => {
  const { lang, mode, currentLang } = useContext(RootContext);
  const dark = mode !== EThemes.light;
  const [active, setActive] = useState<number | null>(null);
  const [focusVersion, setFocusVersion] = useState(0);
  const [resetVersion, setResetVersion] = useState(0);
  const { data, isLoading: albumLoading, error, mutate } = useAlbums();
  const trips = useMemo(() => recordsFromTravelAlbum(data ?? []), [data]);
  const { data: records = trips } = useSWR(
    trips.length ? ['trip-coordinates', trips] : null,
    () => Promise.all(trips.map(geocodeDestination)),
    { revalidateOnFocus: false },
  );
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const selectTrip = useCallback((index: number) => {
    setViewerIndex(0);
    setActive(index);
    setFocusVersion((version) => version + 1);
    setViewerVisible(false);
  }, []);
  const selected = active === null ? null : records[active];
  const selectedAlbum = selected ? findAlbum(data ?? [], selected.album) : undefined;
  const albumImages =
    selectedAlbum?.children
      ?.filter((node) => node.type === 'file' && node.originPath)
      .map((node) => node.originPath as string) || [];
  const resetGlobe = () => {
    setActive(null);
    setViewerVisible(false);
    setResetVersion((version) => version + 1);
  };

  return (
    <main
      className={`${styles.page} ${dark ? styles.dark : styles.light}`}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (!viewerVisible && !target.closest('[data-destinations-interactive]')) resetGlobe();
      }}
    >
      <section className={`${styles.hero} ${selected ? styles.hasAlbum : styles.noAlbum}`}>
        <div className={styles.intro}>
          <div
            className={styles.destinationList}
            aria-label={currentLang.navigation.destinations}
            data-destinations-interactive
          >
            {albumLoading &&
              Array.from({ length: 4 }, (_, index) => (
                <Skeleton
                  key={`destination-skeleton-${index}`}
                  className={styles.destinationSkeleton}
                  animation="gradient"
                  rowCol={[
                    [
                      { width: '18px', height: '10px' },
                      { width: '46%', height: '18px', marginLeft: '10px' },
                      { width: '42px', height: '10px', marginLeft: 'auto' },
                    ],
                  ]}
                />
              ))}
            {!albumLoading && !records.length && (
              <PageState
                message={error ? currentLang.albums.loadError : currentLang.destinations.empty}
                retry={error ? () => mutate() : undefined}
              />
            )}
            {!albumLoading &&
              records.map((trip, index) => (
                <button
                  type="button"
                  key={`${trip.date}-${trip.destination}`}
                  className={`${styles.destinationItem} ${active === index ? styles.active : ''}`}
                  aria-pressed={index === active}
                  onClick={() => selectTrip(index)}
                >
                  <span>{(index + 1).toString().padStart(2, '0')}</span>
                  <span className={styles.destinationMeta}>
                    <strong>{trip.destination}</strong>
                    {trip.country && <small>{trip.country}</small>}
                  </span>
                  <time>
                    {new Date(`${trip.date}T00:00:00`).toLocaleDateString(lang === ELang.zhCN ? 'zh-CN' : 'en-US', {
                      year: 'numeric',
                      month: 'short',
                    })}
                  </time>
                </button>
              ))}
          </div>
        </div>
        <div className={styles.globeWrap} data-destinations-interactive>
          <TripGlobe
            active={active}
            dark={dark}
            records={records}
            focusVersion={focusVersion}
            resetVersion={resetVersion}
            onSelect={selectTrip}
          />
        </div>
        {selected && (
          <aside className={styles.albumPanel} aria-live="polite" data-destinations-interactive>
            <div className={styles.albumHeading}>
              <strong>{selected.destination}</strong>
              <button type="button" aria-label={currentLang.common.close} onClick={resetGlobe}>
                <CloseIcon />
              </button>
            </div>
            {!albumLoading && albumImages.length === 0 && (
              <div className={styles.albumStatus}>{currentLang.albums.noPhotos}</div>
            )}
            {albumImages.length > 0 && (
              <div className={styles.albumGrid}>
                {albumImages.slice(0, 3).map((src, index) => (
                  <button
                    type="button"
                    key={src}
                    className={styles.albumImage}
                    onClick={() => {
                      setViewerIndex(index);
                      setViewerVisible(true);
                    }}
                  >
                    <Image src={src} alt={`${selected.destination} ${index + 1}`} fit="cover" lazy />
                  </button>
                ))}
                {albumImages.length > 3 && (
                  <span className={styles.morePhotos}>
                    +{albumImages.length - 3} {currentLang.destinations.photos}
                  </span>
                )}
              </div>
            )}
            <ImageViewer
              images={albumImages}
              index={viewerIndex}
              visible={viewerVisible}
              trigger={() => null}
              closeOnOverlay
              zIndex={10000}
              onIndexChange={(index) => setViewerIndex(index)}
              onClose={() => setViewerVisible(false)}
            />
          </aside>
        )}
      </section>
    </main>
  );
};
