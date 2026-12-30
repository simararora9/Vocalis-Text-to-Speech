import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  AudioLines, Download, FileAudio, History, Languages, LoaderCircle,
  Mic2, Play, RotateCcw, Sparkles, Trash2, Volume2, WandSparkles
} from 'lucide-react';

const API = 'http://127.0.0.1:5000';
const MAX_CHARS = 5000;

export default function App() {
  const [text, setText] = useState('Hello! Welcome to Vocalis, your personal text-to-speech studio. Type something here and turn your words into audio.');
  const [voices, setVoices] = useState([]);
  const [voice, setVoice] = useState('en-US-AriaNeural');
  const [rate, setRate] = useState(0);
  const [pitch, setPitch] = useState(0);
  const [audioUrl, setAudioUrl] = useState('');
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const wordCount = useMemo(() => text.trim() ? text.trim().split(/\s+/).length : 0, [text]);
  const selectedVoice = voices.find((item) => item.id === voice);

  async function loadVoices() {
    try {
      const response = await fetch(`${API}/api/voices`);
      const data = await response.json();
      if (data.success && data.voices.length) {
        setVoices(data.voices);
        setVoice((current) => data.voices.some((v) => v.id === current) ? current : data.voices[0].id);
        if (data.notice) setNotice(data.notice);
      }
    } catch {
      setError('Cannot connect to the backend. Start the Flask server first.');
    }
  }

  async function loadHistory() {
    try {
      const response = await fetch(`${API}/api/history`);
      const data = await response.json();
      if (data.success) setHistory(data.history);
    } catch { /* The main interface remains usable while history loads. */ }
  }

  useEffect(() => {
    loadVoices();
    loadHistory();
  }, []);

  async function generateSpeech() {
    setError('');
    setNotice('');
    if (!text.trim()) return setError('Please enter some text first.');
    if (text.length > MAX_CHARS) return setError(`Please keep your text under ${MAX_CHARS} characters.`);
    if (!voice) return setError('Please select a voice.');

    setLoading(true);
    setAudioUrl('');
    try {
      const response = await fetch(`${API}/api/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice, rate, pitch }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Speech generation failed.');
      setAudioUrl(data.audio_url);
      await loadHistory();
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function removeHistory(id) {
    try {
      const response = await fetch(`${API}/api/history/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Could not delete this item.');
      await loadHistory();
    } catch (err) { setError(err.message); }
  }

  function useHistory(item) {
    setText(item.text_preview);
    setVoice(item.voice);
    setAudioUrl(item.audio_url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-icon"><AudioLines size={21}/></span> vocalis<span className="brand-dot">.</span></a>
        <div className="topbar-right"><span className="status-dot"/> Studio is ready <span className="avatar">V</span></div>
      </header>

      <section className="hero">
        <div className="eyebrow"><Sparkles size={14}/> YOUR PERSONAL VOICE STUDIO</div>
        <h1>Give your words<br/><span>a voice.</span></h1>
        <p>Transform text into natural-sounding speech in just a few clicks.</p>
      </section>

      <div className="workspace">
        <section className="panel editor-panel">
          <div className="panel-heading">
            <div><div className="section-kicker">01 / INPUT</div><h2>Write your script</h2></div>
            <span className="soft-tag"><WandSparkles size={13}/> Text to speech</span>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX_CHARS}
            placeholder="Start typing or paste your text here..."
            aria-label="Text to convert into speech"
          />
          <div className="editor-footer"><span>{wordCount} words</span><span>{text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()} characters</span></div>

          <div className="section-divider"/>
          <div className="section-kicker">02 / VOICE SETTINGS</div>
          <div className="settings-grid">
            <label className="field full-field">
              <span><Languages size={15}/> Language & voice</span>
              <select value={voice} onChange={(e) => setVoice(e.target.value)}>
                {voices.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.locale} · {item.gender}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Speaking speed <b>{rate > 0 ? '+' : ''}{rate}%</b></span>
              <input type="range" min="-50" max="50" step="5" value={rate} onChange={(e) => setRate(Number(e.target.value))}/>
              <small>Slower <span>Faster</span></small>
            </label>
            <label className="field">
              <span>Voice pitch <b>{pitch > 0 ? '+' : ''}{pitch} Hz</b></span>
              <input type="range" min="-50" max="50" step="5" value={pitch} onChange={(e) => setPitch(Number(e.target.value))}/>
              <small>Lower <span>Higher</span></small>
            </label>
          </div>

          {error && <div className="message error-message">{error}</div>}
          {notice && <div className="message notice-message">{notice}</div>}
          <div className="actions">
            <button className="generate-button" onClick={generateSpeech} disabled={loading}>
              {loading ? <><LoaderCircle className="spin" size={18}/> Creating your audio...</> : <><Sparkles size={17}/> Generate speech <span>→</span></>}
            </button>
            <button className="clear-button" onClick={() => {setText(''); setAudioUrl(''); setError('');}} title="Clear text"><RotateCcw size={16}/></button>
          </div>
        </section>

        <aside className="right-column">
          <section className="panel output-panel">
            <div className="section-kicker">03 / YOUR AUDIO</div>
            <div className="output-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-core"><AudioLines size={35}/></div></div>
            <h2>{audioUrl ? 'Your audio is ready' : 'Your audio will appear here'}</h2>
            <p>{audioUrl ? `Voice: ${selectedVoice?.name || voice}` : 'Your generated speech will be ready to play and download.'}</p>
            {audioUrl ? (
              <>
                <audio className="audio-player" controls src={audioUrl}/>
                <a className="download-button" href={`${API}/api/download/${audioUrl.split("/").pop()}`} ><Download size={16}/> Download MP3</a>
              </>
            ) : <div className="empty-audio"><Volume2 size={17}/> Waiting for your first generation</div>}
          </section>

          <section className="panel history-panel">
            <div className="history-heading"><div><div className="section-kicker">YOUR LIBRARY</div><h2><History size={18}/> Recent history</h2></div><span className="count-pill">{history.length}</span></div>
            {history.length ? <div className="history-list">
              {history.map((item) => <div className="history-item" key={item.id}>
                <button className="history-play" onClick={() => useHistory(item)} aria-label="Load this conversion"><Play size={14} fill="currentColor"/></button>
                <button className="history-copy" onClick={() => useHistory(item)}><strong>{item.text_preview}</strong><small>{item.voice} · {new Date(item.created_at).toLocaleDateString()}</small></button>
                <button className="delete-button" onClick={() => removeHistory(item.id)} aria-label="Delete history item"><Trash2 size={15}/></button>
              </div>)}
            </div> : <div className="history-empty"><FileAudio size={20}/><span>Your recent conversions will show up here.</span></div>}
          </section>
        </aside>
      </div>
      <footer><span>VOCALIS STUDIO</span><span>Made with care · React + Flask</span></footer>
    </main>
  );
}
