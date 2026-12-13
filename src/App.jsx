import React, { useRef, useState } from 'react';

const emptyCard = () => ({
  id: String(Date.now()),
  enabled: true,
  front: '',
  back: '',
  frontImage: '',
  backImage: '',
  frontSeconds: 5,
  backSeconds: 5,
  updated: new Date().toISOString(),
});

function ImageField({ label, value, preview, onPick, onChange }) {
  const inputRef = useRef(null);
  return (
    <div>
      <div style={{ display: 'flex', gap: 6 }}>
        <input
          placeholder={`${label} (images/file.jpg)`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{ flex: 1 }}
        />
        <button type="button" onClick={() => inputRef.current && inputRef.current.click()}>Browse</button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files && e.target.files[0];
            if (file) onPick(file);
            e.target.value = '';
          }}
        />
      </div>
      {preview && (
        <img src={preview} alt="" style={{ marginTop: 6, maxWidth: '100%', maxHeight: 120, objectFit: 'contain', borderRadius: 4 }} />
      )}
    </div>
  );
}

export default function App() {
  const [groups, setGroups] = useState([
    { name: 'sample', cards: [emptyCard()] },
  ]);
  const [active, setActive] = useState(0);
  const [previews, setPreviews] = useState({});
  const [dirHandle, setDirHandle] = useState(null);
  const [status, setStatus] = useState('');

  const group = groups[active] || groups[0];

  const pickGroupsDir = async () => {
    if (!window.showDirectoryPicker) {
      setStatus('This browser cannot write folders. Use Chrome or Edge.');
      return;
    }
    try {
      const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
      setDirHandle(handle);
      setStatus(`Writing into ${handle.name}`);
    } catch (e) {
      if (e && e.name !== 'AbortError') setStatus(String(e.message || e));
    }
  };

  const writeImage = async (groupName, file) => {
    if (!dirHandle) throw new Error('Pick the groups folder first');
    const groupDir = await dirHandle.getDirectoryHandle(groupName, { create: true });
    const imagesDir = await groupDir.getDirectoryHandle('images', { create: true });
    const fileHandle = await imagesDir.getFileHandle(file.name, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(file);
    await writable.close();
  };

  const updateCard = (i, patch) => {
    setGroups((gs) => gs.map((g, gi) => {
      if (gi !== active) return g;
      const cards = g.cards.map((c, ci) => ci === i ? { ...c, ...patch, updated: new Date().toISOString() } : c);
      return { ...g, cards };
    }));
  };

  const pickImage = async (cardIndex, side, file) => {
    const card = group.cards[cardIndex];
    if (!card) return;
    const path = `images/${file.name}`;
    const url = URL.createObjectURL(file);
    updateCard(cardIndex, side === 'front' ? { frontImage: path } : { backImage: path });
    setPreviews((p) => ({ ...p, [`${card.id}:${side}`]: url }));
    if (!dirHandle) {
      setStatus('Path set. Pick the groups folder so Browse can copy the file.');
      return;
    }
    try {
      await writeImage(group.name, file);
      setStatus(`Copied ${file.name} → ${group.name}/images/`);
    } catch (e) {
      setStatus(`Could not copy: ${e.message || e}`);
    }
  };

  const addCard = () => {
    setGroups((gs) => gs.map((g, gi) => gi === active ? { ...g, cards: [...g.cards, emptyCard()] } : g));
  };

  const addGroup = () => {
    const name = prompt('Group folder name') || `group-${groups.length + 1}`;
    setGroups((gs) => [...gs, { name, cards: [emptyCard()] }]);
    setActive(groups.length);
  };

  const exportPack = async () => {
    const index = { groups: groups.map((g) => g.name) };
    if (dirHandle) {
      try {
        const indexHandle = await dirHandle.getFileHandle('index.json', { create: true });
        const iw = await indexHandle.createWritable();
        await iw.write(JSON.stringify(index, null, 2));
        await iw.close();
        for (const g of groups) {
          const groupDir = await dirHandle.getDirectoryHandle(g.name, { create: true });
          const cardHandle = await groupDir.getFileHandle('cards.json', { create: true });
          const cw = await cardHandle.createWritable();
          await cw.write(JSON.stringify({ cards: g.cards }, null, 2));
          await cw.close();
        }
        setStatus('Wrote index.json and cards.json into the groups folder.');
        return;
      } catch (e) {
        setStatus(`Write failed: ${e.message || e}`);
      }
    }
    const files = [{ name: 'groups/index.json', text: JSON.stringify(index, null, 2) }];
    groups.forEach((g) => {
      files.push({
        name: `groups/${g.name}/cards.json`,
        text: JSON.stringify({ cards: g.cards }, null, 2),
      });
    });
    files.forEach((f) => {
      const blob = new Blob([f.text], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = f.name.split('/').pop();
      a.click();
      URL.revokeObjectURL(a.href);
    });
    setStatus('Downloaded JSON. Pick the groups folder so Export and Browse can write files directly.');
  };

  return (
    <div style={{ fontFamily: 'Jost, system-ui, sans-serif', padding: 24, maxWidth: 900, margin: '0 auto' }}>
      <h1 style={{ marginTop: 0 }}>Flashcards companion</h1>
      <p style={{ opacity: 0.7 }}>Edit groups and cards. Browse sets the image path to images/filename. Copy that file into the group images folder on the Pi.</p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        {groups.map((g, i) => (
          <button key={g.name} onClick={() => setActive(i)} style={{ fontWeight: i === active ? 700 : 400 }}>
            {g.name}
          </button>
        ))}
        <button onClick={addGroup}>+ group</button>
        <button onClick={pickGroupsDir}>{dirHandle ? `Folder: ${dirHandle.name}` : 'Pick groups folder'}</button>
        <button onClick={exportPack}>Export JSON</button>
      </div>
      {status && <div style={{ marginBottom: 12, fontSize: 14, opacity: 0.75 }}>{status}</div>}

      {group && (
        <div>
          <h2>{group.name}</h2>
          {group.cards.map((c, i) => (
            <div key={c.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginBottom: 12 }}>
              <label>
                <input type="checkbox" checked={c.enabled} onChange={(e) => updateCard(i, { enabled: e.target.checked })} /> enabled
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
                <textarea placeholder="Question" value={c.front} onChange={(e) => updateCard(i, { front: e.target.value })} rows={3} />
                <textarea placeholder="Answer" value={c.back} onChange={(e) => updateCard(i, { back: e.target.value })} rows={3} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
                <ImageField
                  label="front image"
                  value={c.frontImage}
                  preview={previews[`${c.id}:front`]}
                  onChange={(v) => updateCard(i, { frontImage: v })}
                  onPick={(file) => pickImage(i, 'front', file)}
                />
                <ImageField
                  label="back image"
                  value={c.backImage}
                  preview={previews[`${c.id}:back`]}
                  onChange={(v) => updateCard(i, { backImage: v })}
                  onPick={(file) => pickImage(i, 'back', file)}
                />
              </div>
              <div style={{ display: 'flex', gap: 12, marginTop: 8, fontSize: 14 }}>
                <label>Front s <input type="number" min={1} value={c.frontSeconds} onChange={(e) => updateCard(i, { frontSeconds: Number(e.target.value) })} style={{ width: 60 }} /></label>
                <label>Back s <input type="number" min={1} value={c.backSeconds} onChange={(e) => updateCard(i, { backSeconds: Number(e.target.value) })} style={{ width: 60 }} /></label>
                <span style={{ opacity: 0.5 }}>updated {c.updated}</span>
              </div>
            </div>
          ))}
          <button onClick={addCard}>+ card</button>
        </div>
      )}
    </div>
  );
}
