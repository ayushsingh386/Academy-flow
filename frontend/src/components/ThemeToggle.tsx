import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { gsap } from 'gsap';
import * as THREE from 'three';
import { useTheme } from '../context/ThemeContext';

export const ThemeToggle: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const meshRef = useRef<THREE.Mesh | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    // 1. Setup Three.js Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.z = 3.5;

    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current,
      alpha: true,
      antialias: true
    });
    renderer.setSize(32, 32);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    rendererRef.current = renderer;

    // 2. Create Geometry and Material (Glowing sphere representing the Sun/Moon)
    const geometry = new THREE.SphereGeometry(1, 32, 32);
    // Standard basic material that glows without complex lights
    const material = new THREE.MeshBasicMaterial({
      color: theme === 'light' ? 0xffb703 : 0x94a3b8,
      wireframe: true
    });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    meshRef.current = mesh;

    // 3. Animation Loop
    let animationFrameId: number;
    const animate = () => {
      if (meshRef.current) {
        // Slow constant rotation
        meshRef.current.rotation.y += 0.01;
        meshRef.current.rotation.x += 0.005;
      }
      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(animate);
    };
    animate();

    // Clean up
    return () => {
      cancelAnimationFrame(animationFrameId);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, []);

  // 4. GSAP Morph/Animation on theme change
  useEffect(() => {
    if (!meshRef.current) return;

    const material = meshRef.current.material as THREE.MeshBasicMaterial;

    if (theme === 'light') {
      // Morph color to warm yellow
      gsap.to(material.color, {
        r: 1, // 0xff / 255
        g: 0.71, // 0xb7 / 255
        b: 0.01, // 0x03 / 255
        duration: 0.6,
        ease: 'power2.out'
      });
      // Spin fast during transition
      gsap.to(meshRef.current.rotation, {
        y: meshRef.current.rotation.y + Math.PI * 2,
        duration: 0.8,
        ease: 'back.out(1.7)'
      });
    } else {
      // Morph color to cool slate
      gsap.to(material.color, {
        r: 0.58, // 0x94 / 255
        g: 0.64, // 0xa3 / 255
        b: 0.72, // 0xb8 / 255
        duration: 0.6,
        ease: 'power2.out'
      });
      // Spin fast during transition
      gsap.to(meshRef.current.rotation, {
        y: meshRef.current.rotation.y - Math.PI * 2,
        duration: 0.8,
        ease: 'back.out(1.7)'
      });
    }
  }, [theme]);

  return (
    <button
      onClick={toggleTheme}
      className="relative flex items-center w-16 h-9 bg-slate-100 dark:bg-slate-800 rounded-full p-1 cursor-pointer transition-colors duration-300 outline-none border border-slate-200/50 dark:border-slate-700/50"
      aria-label="Toggle Theme"
    >
      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 700, damping: 30 }}
        className="z-10 flex items-center justify-center w-7 h-7 bg-white dark:bg-slate-900 rounded-full shadow-md pointer-events-none"
        style={{
          marginLeft: theme === 'dark' ? 'auto' : '0px'
        }}
      >
        {/* Three.js 3D WebGL Canvas */}
        <canvas ref={canvasRef} className="w-8 h-8" />
      </motion.div>

      {/* Decorative Icons/Indicators in Background */}
      <span className="absolute left-2.5 text-xs select-none pointer-events-none">☀️</span>
      <span className="absolute right-2.5 text-xs select-none pointer-events-none">🌙</span>
    </button>
  );
};
