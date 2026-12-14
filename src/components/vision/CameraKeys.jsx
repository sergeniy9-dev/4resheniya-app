import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const KEYS = {
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
};
const editing = target => Boolean(target?.closest?.('input,textarea,select,[contenteditable="true"]'));

export function CameraKeys({ speed = 3, mode = 'orbit' }) {
  const controls = useThree((s) => s.controls);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const pressed = useRef({});

  useEffect(() => {
    const down = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || editing(e.target)) return;
      const k = e.code;
      if (k === 'ShiftLeft' || k === 'ShiftRight') pressed.current.shift = true;
      Object.keys(KEYS).forEach((dir) => {
        if (KEYS[dir].includes(k)) { pressed.current[dir] = true; e.preventDefault(); invalidate(); }
      });
    };
    const up = (e) => {
      const k = e.code;
      if (k === 'ShiftLeft' || k === 'ShiftRight') pressed.current.shift = false;
      Object.keys(KEYS).forEach((dir) => {
        if (KEYS[dir].includes(k)) pressed.current[dir] = false;
      });
    };
    const blur = () => { pressed.current = {}; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, [invalidate]);

  useFrame((_, delta) => {
    if (!controls || controls.enabled===false) return;
    const p = pressed.current;
    const fz = (p.forward ? 1 : 0) - (p.back ? 1 : 0);
    const rx = (p.right ? 1 : 0) - (p.left ? 1 : 0);
    if (!fz && !rx) return;

    const fwd = new THREE.Vector3();
    const right = new THREE.Vector3();
    if (mode === 'top') {
      fwd.set(0, 0, -1);
      right.set(1, 0, 0);
    } else {
      camera.getWorldDirection(fwd);
      fwd.y = 0;
      if (fwd.lengthSq() < 1e-8) fwd.set(0, 0, -1);
      fwd.normalize();
      right.crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    }

    const mult = p.shift ? 2.5 : 1;
    const move = new THREE.Vector3()
      .addScaledVector(fwd, fz)
      .addScaledVector(right, rx)
      .normalize()
      .multiplyScalar(speed * Math.min(delta, .05) * mult);

    camera.position.add(move);
    controls.target.add(move);
    controls.update();
    invalidate();
  });

  return null;
}
