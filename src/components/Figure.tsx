import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useLife } from "../life/Life";
import { createFigure, figureKey, type FigureLook } from "./figureModel";

export type { FigureLook };

const FIGURE_STYLE = {
  colorScheme: "only light",
  forcedColorAdjust: "none",
  filter: "none",
} as const;

export function Figure({ look, caption }: { look: FigureLook; caption?: string }) {
  const person = useLife().person;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const turn = useRef(0);
  const lookRef = useRef(look);
  const personRef = useRef(person);
  lookRef.current = look;
  personRef.current = person;
  const key = figureKey(look, person);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const worn = lookRef.current;
    const who = personRef.current;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(26, 200 / 460, 0.1, 30);
    camera.position.set(0, 0.92, 4.35);
    camera.lookAt(0, 0.86, 0);

    scene.add(new THREE.HemisphereLight(0xfff4e8, 0xb7aa9a, 0.95));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(1.8, 3.4, 2.6);
    scene.add(keyLight);
    const fill = new THREE.DirectionalLight(0xffe6cc, 0.38);
    fill.position.set(-2.4, 1.8, 1.6);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 0.55);
    rim.position.set(-0.6, 2.4, -2.8);
    scene.add(rim);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 24),
      new THREE.MeshBasicMaterial({ color: 0x1b1915, transparent: true, opacity: 0.12 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.001;
    scene.add(shadow);

    const model = createFigure(worn, who);
    const pivot = new THREE.Group();
    model.group.position.y = -0.05;
    pivot.add(model.group);
    scene.add(pivot);

    const draw = () => {
      pivot.rotation.y = turn.current;
      renderer.render(scene, camera);
    };

    const fit = () => {
      const width = canvas.clientWidth || 200;
      const height = canvas.clientHeight || Math.round(width * (460 / 200));
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      draw();
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);

    let drag: { x: number; y: number; turn: number; active: boolean } | null = null;
    const down = (event: PointerEvent) => {
      drag = { x: event.clientX, y: event.clientY, turn: turn.current, active: false };
      canvas.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.active) {
        if (Math.abs(dx) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          drag = null;
          return;
        }
        drag.active = true;
      }
      event.preventDefault();
      turn.current = drag.turn - dx * 0.018;
      draw();
    };
    const up = () => {
      drag = null;
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);

    return () => {
      observer.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      model.dispose();
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
      renderer.dispose();
    };
  }, [key]);

  return (
    <figure
      className="figure"
      data-shoulders={person.body}
      data-skin={person.skin}
      data-hair={person.hair}
      data-beard={person.beard}
      data-glasses={person.glasses}
      data-face={person.face}
      style={FIGURE_STYLE}
    >
      <canvas ref={canvasRef} role="img" aria-label={caption ?? "Outfit on a figure"} />
    </figure>
  );
}
