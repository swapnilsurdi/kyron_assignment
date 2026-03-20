import React, { useMemo } from 'react';
import ChatInterface from './components/ChatInterface';
import { FaHospital, FaArrowLeft } from 'react-icons/fa';
import './KyronScheduler.css';

// Generate particle data once, outside render cycle
const PARTICLE_COUNT = 20;

const KyronScheduler = ({ navigateTo }) => {
  // Memoize particle styles so they don't re-randomize on every render
  const particles = useMemo(() =>
    Array.from({ length: PARTICLE_COUNT }).map((_, i) => ({
      key: i,
      style: {
        '--x': `${Math.random() * 100}%`,
        '--y': `${Math.random() * 100}%`,
        '--duration': `${15 + Math.random() * 20}s`,
        '--delay': `${Math.random() * 10}s`,
        '--size': `${2 + Math.random() * 4}px`,
      },
    })),
  []);

  return (
    <div className="kyron-app">
      {/* Animated Background */}
      <div className="kyron-bg">
        <div className="bg-gradient-1" />
        <div className="bg-gradient-2" />
        <div className="bg-gradient-3" />
        <div className="bg-particles">
          {particles.map(p => (
            <div key={p.key} className="particle" style={p.style} />
          ))}
        </div>
      </div>

      {/* Top Bar */}
      <header className="kyron-header">
        <button className="back-btn glass-btn" onClick={() => navigateTo('home')} aria-label="Back to portfolio">
          <FaArrowLeft />
          <span>Portfolio</span>
        </button>
        <div className="kyron-logo">
          <div className="logo-icon">
            <FaHospital />
          </div>
          <div className="logo-text">
            <span className="logo-name">Kyron Medical</span>
            <span className="logo-tagline">Patient Scheduling Assistant</span>
          </div>
        </div>
        <div className="header-spacer" />
      </header>

      {/* Main Chat Area */}
      <main className="kyron-main">
        <ChatInterface />
      </main>
    </div>
  );
};

export default KyronScheduler;
