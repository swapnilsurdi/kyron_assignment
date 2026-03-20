import React, { useState, useRef, useEffect } from 'react';
import { FaPhoneAlt, FaPhoneSlash, FaMicrophone, FaMicrophoneSlash, FaVolumeUp, FaHistory } from 'react-icons/fa';
import { loadCallerContext, saveCallerContext } from '../services/vapiService';

const VoiceCallPanel = ({ chatHistory, patientInfo, onClose, isVisible }) => {
  const [callState, setCallState] = useState('idle'); // idle | connecting | active | ended
  const [isMuted, setIsMuted] = useState(false);
  const [transcript, setTranscript] = useState([]);
  const [duration, setDuration] = useState(0);
  const [returningCaller, setReturningCaller] = useState(null); // prior call context if found

  const timerRef = useRef(null);
  const transcriptEndRef = useRef(null);
  const vapiRef = useRef(null);

  useEffect(() => {
    if (callState === 'active') {
      timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [callState]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  // Check for returning caller context when phone is available
  useEffect(() => {
    if (patientInfo?.phone) {
      const prior = loadCallerContext(patientInfo.phone);
      if (prior) setReturningCaller(prior);
    }
  }, [patientInfo?.phone]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
    };
  }, []);

  const formatDuration = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };


  const startCall = async () => {
    setCallState('connecting');
    setTranscript([]);
    setDuration(0);

    try {
      const { initVapi, startWebCall } = await import('../services/vapiService');

      const publicKey = import.meta.env.VITE_VAPI_PUBLIC_KEY;
      if (!publicKey) {
        setTranscript([{ role: 'system', text: 'Voice calling is not configured. Set VITE_VAPI_PUBLIC_KEY to enable.' }]);
        setCallState('idle');
        return;
      }

      const vapi = await initVapi(publicKey);
      vapiRef.current = vapi;

      await startWebCall({
        chatHistory,
        patientInfo,
        returningCallerContext: returningCaller,
        onCallStart: () => {
          setCallState('active');
          const greeting = returningCaller
            ? `Call connected. Kyra remembers your previous conversation from ${new Date(returningCaller.lastCallAt).toLocaleDateString()}.`
            : 'Call connected. Kyra is ready to help you.';
          setTranscript(prev => [...prev, { role: 'system', text: greeting }]);
        },
        onCallEnd: () => {
          setCallState('ended');
          clearInterval(timerRef.current);

          // Persist this call's context for returning caller memory
          if (patientInfo?.phone) {
            saveCallerContext(patientInfo.phone, patientInfo.name, transcript);
          }
        },
        onMessage: (msg) => {
          // Transcript lines
          if (msg.type === 'transcript' && msg.transcriptType === 'final') {
            setTranscript(prev => [...prev, {
              role: msg.role === 'assistant' ? 'ai' : 'user',
              text: msg.transcript,
            }]);
          }
        },
        onError: (err) => {
          console.error('Vapi error:', err);
          setTranscript(prev => [...prev, { role: 'system', text: `Call error: ${err.message || 'Unknown error'}` }]);
          setCallState('idle');
        },
      });
    } catch (err) {
      console.error('Failed to start call:', err);
      setTranscript([{ role: 'system', text: `Failed to start call: ${err.message}` }]);
      setCallState('idle');
    }
  };

  const endCall = () => {
    vapiRef.current?.stop();
    setCallState('ended');
    clearInterval(timerRef.current);
    if (patientInfo?.phone) {
      saveCallerContext(patientInfo.phone, patientInfo.name, transcript);
    }
  };

  const toggleMute = () => {
    vapiRef.current?.setMuted(!isMuted);
    setIsMuted(m => !m);
  };

  if (!isVisible) return null;

  return (
    <div className="voice-call-panel glass-card">
      {/* Header */}
      <div className="voice-call-header">
        <div className="voice-call-title">
          <FaPhoneAlt className="phone-icon" />
          <div>
            <h4>Voice Call with Kyra</h4>
            <span className="call-status">
              {callState === 'idle' && 'Ready to call'}
              {callState === 'connecting' && 'Connecting...'}
              {callState === 'active' && formatDuration(duration)}
              {callState === 'ended' && `Call ended — ${formatDuration(duration)}`}
            </span>
          </div>
        </div>

        <div className="voice-header-right">
          {returningCaller && callState === 'idle' && (
            <span className="returning-caller-badge">
              <FaHistory /> Returning caller
            </span>
          )}
          <button className="voice-close-btn" onClick={onClose} aria-label="Close voice panel">&times;</button>
        </div>
      </div>

      {/* Audio Visualizer */}
      {callState === 'active' && (
        <div className="audio-visualizer" aria-hidden="true">
          {['0s', '0.1s', '0.2s', '0.15s', '0.25s', '0.05s', '0.3s'].map((delay, i) => (
            <div key={i} className="viz-bar" style={{ '--delay': delay }} />
          ))}
        </div>
      )}

      {/* Live Transcript */}
      <div className="voice-transcript">
        {transcript.length === 0 && callState === 'idle' && (
          <div className="transcript-empty">
            <FaVolumeUp />
            <p>
              {returningCaller
                ? `Welcome back${returningCaller.patientName ? `, ${returningCaller.patientName.split(' ')[0]}` : ''}! Kyra will remember your last conversation.`
                : "Start a voice call to continue your conversation with Kyra. She'll pick up right where the chat left off."
              }
            </p>
          </div>
        )}
        {transcript.map((t, i) => (
          <div key={i} className={`transcript-line ${t.role}`}>
            <span className="transcript-role">
              {t.role === 'ai' ? 'Kyra' : t.role === 'user' ? 'You' : 'System'}
            </span>
            <span className="transcript-text">{t.text}</span>
          </div>
        ))}
        <div ref={transcriptEndRef} />
      </div>

      {/* Call Controls */}
      <div className="voice-controls">
        {(callState === 'idle' || callState === 'ended') ? (
          <button className="call-btn start-call" onClick={startCall} aria-label="Start voice call">
            <FaPhoneAlt />
            <span>{callState === 'ended' ? 'Call Again' : 'Start Call'}</span>
          </button>
        ) : callState === 'connecting' ? (
          <div className="connecting-animation" aria-label="Connecting">
            <div className="pulse-ring" />
            <FaPhoneAlt className="connecting-icon" />
          </div>
        ) : (
          <>
            <button
              className={`call-btn mute-btn ${isMuted ? 'muted' : ''}`}
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
            >
              {isMuted ? <FaMicrophoneSlash /> : <FaMicrophone />}
            </button>
            <button className="call-btn end-call" onClick={endCall} aria-label="End call">
              <FaPhoneSlash />
              <span>End Call</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default VoiceCallPanel;
