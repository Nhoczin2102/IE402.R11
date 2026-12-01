import { useEffect, RefObject } from 'react';
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export function useViewportTheme(
  isNight: boolean,
  sceneRef: RefObject<THREE.Scene | null>,
  rendererRef: RefObject<THREE.WebGLRenderer | null>,
  bloomPassRef: RefObject<UnrealBloomPass | null>
): void {
  useEffect(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    const bloomPass = bloomPassRef.current;
    if (!scene || !renderer || !bloomPass) return;

    if (isNight) {
      scene.background = new THREE.Color('#060d1f');
      scene.fog = new THREE.FogExp2('#060d1f', 0.0038);
      // Dịu ánh sáng môi trường & nâng ngưỡng Bloom lên 1.28 để tường trắng, đường, xe KHÔNG bị chói lóa
      scene.environmentIntensity = 0.22;
      renderer.toneMappingExposure = 0.82;
      bloomPass.strength = 0.16;
      bloomPass.threshold = 1.28;
      bloomPass.radius = 0.22;
    } else {
      scene.background = new THREE.Color('#bae6fd');
      scene.fog = new THREE.FogExp2('#e0f2fe', 0.0018);
      scene.environmentIntensity = 0.38;
      renderer.toneMappingExposure = 0.86;
      bloomPass.strength = 0;
      bloomPass.threshold = 1.3;
      bloomPass.radius = 0;
    }

    scene.children.forEach((obj) => {
      if (obj instanceof THREE.HemisphereLight) {
        obj.intensity = isNight ? 0.42 : 0.72;
        obj.color.set(isNight ? '#93c5fd' : '#f0f9ff');
        obj.groundColor.set(isNight ? '#0b1220' : '#334155');
      } else if (obj instanceof THREE.DirectionalLight) {
        if (obj.castShadow) {
          obj.intensity = isNight ? 0.68 : 1.35;
          obj.color.set(isNight ? '#dbeafe' : '#ffffff');
        } else {
          obj.intensity = isNight ? 0.25 : 0.3;
        }
      }
    });
  }, [isNight, sceneRef, rendererRef, bloomPassRef]);
}
