import { useState, useRef, useCallback, useEffect } from 'react';
import { Trash2, Upload } from 'lucide-react';

const CANVAS_W = 960;
const CANVAS_H = 540;

const ELEMENT_TYPES = [
    { type: 'static_text',        label: 'Teks Statis',       icon: '✏️',  defaultContent: 'Teks Baru',        color: '#1a1a1a', fontSize: 16, fontWeight: 'normal' },
    { type: 'event_title',        label: 'Judul Event',        icon: '🏆',  defaultContent: '{{event_title}}',  color: '#1a1a1a', fontSize: 32, fontWeight: 'bold'   },
    { type: 'participant_name',   label: 'Nama Peserta',       icon: '👤',  defaultContent: '{{name}}',         color: '#2563eb', fontSize: 40, fontWeight: 'bold'   },
    { type: 'certificate_number', label: 'Nomor Sertifikat',   icon: '#️⃣', defaultContent: '{{cert_number}}',  color: '#1a1a1a', fontSize: 16, fontWeight: 'normal' },
    { type: 'date',               label: 'Tanggal',            icon: '📅',  defaultContent: '{{date}}',         color: '#1a1a1a', fontSize: 16, fontWeight: 'normal' },
    { type: 'organization',       label: 'Organisasi',         icon: '🏢',  defaultContent: '{{organization}}', color: '#1a1a1a', fontSize: 18, fontWeight: 'normal' },
    { type: 'logo',               label: 'Logo',               icon: '🖼️', defaultContent: '',                 isImage: true,    logoWidthPct: 15 },
    { type: 'signature',          label: 'Tanda Tangan',       icon: '✍️',  defaultContent: '',                 isSignature: true, color: '#1a1a1a', fontSize: 14, fontWeight: 'normal', logoWidthPct: 20 },
];

function resolveContent(type, content, sampleData) {
    if (type === 'participant_name')   return sampleData.name        || '{{name}}';
    if (type === 'certificate_number') return sampleData.cert_number || '{{cert_number}}';
    if (type === 'date')               return sampleData.date        || new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    if (type === 'event_title')        return sampleData.event_title || '{{event_title}}';
    if (type === 'organization')       return sampleData.organization || '{{organization}}';
    return content;
}

function FontSizeInput({ value, onChange }) {
    const [raw, setRaw] = useState(String(value ?? 16));

    useEffect(() => {
        setRaw(String(value ?? 16));
    }, [value]);

    const commit = () => {
        const n = parseInt(raw, 10);
        if (!isNaN(n) && n >= 1 && n <= 500) {
            onChange(n);
        } else {
            setRaw(String(value ?? 16));
        }
    };

    return (
        <div className="flex items-center gap-1">
            <button
                className="w-7 h-7 flex items-center justify-center border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 text-sm font-bold select-none"
                onMouseDown={e => { e.preventDefault(); const n = Math.max(1, (parseInt(raw, 10) || value || 16) - 1); setRaw(String(n)); onChange(n); }}
            >−</button>
            <input
                type="text"
                inputMode="numeric"
                value={raw}
                onChange={e => setRaw(e.target.value)}
                onBlur={commit}
                onKeyDown={e => e.key === 'Enter' && commit()}
                className="flex-1 text-xs border border-gray-200 rounded-lg p-2 focus:outline-none focus:border-indigo-400 text-center"
            />
            <button
                className="w-7 h-7 flex items-center justify-center border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 text-sm font-bold select-none"
                onMouseDown={e => { e.preventDefault(); const n = Math.min(500, (parseInt(raw, 10) || value || 16) + 1); setRaw(String(n)); onChange(n); }}
            >+</button>
        </div>
    );
}

export const CertificateCanvas = ({ template, elements, onElementsChange, sampleData = {} }) => {
    const [selected, setSelected]   = useState(null);
    const [dragging, setDragging]   = useState(null);
    const [scale, setScale]         = useState(1);
    const canvasRef                 = useRef(null);
    const containerRef              = useRef(null);
    const dragOffset                = useRef({ x: 0, y: 0 });
    const logoInputRef              = useRef(null);
    const sigInputRef               = useRef(null);

    useEffect(() => {
        if (!containerRef.current) return;
        const obs = new ResizeObserver(entries => {
            const w = entries[0].contentRect.width;
            if (w > 0) setScale(w / CANVAS_W);
        });
        obs.observe(containerRef.current);
        return () => obs.disconnect();
    }, []);

    const handleMouseDown = useCallback((e, elemId) => {
        e.stopPropagation();
        setSelected(elemId);
        const elem = elements.find(el => el.id === elemId);
        if (!elem) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const mouseX = (e.clientX - rect.left) / scale;
        const mouseY = (e.clientY - rect.top)  / scale;
        const elemX  = (elem.x / 100) * CANVAS_W;
        const elemY  = (elem.y / 100) * CANVAS_H;
        dragOffset.current = { x: mouseX - elemX, y: mouseY - elemY };
        setDragging(elemId);
    }, [elements, scale]);

    const handleMouseMove = useCallback((e) => {
        if (!dragging) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const mouseX = (e.clientX - rect.left) / scale;
        const mouseY = (e.clientY - rect.top)  / scale;
        const newX = ((mouseX - dragOffset.current.x) / CANVAS_W) * 100;
        const newY = ((mouseY - dragOffset.current.y) / CANVAS_H) * 100;
        onElementsChange(elements.map(el =>
            el.id === dragging
                ? { ...el, x: Math.max(0, Math.min(95, newX)), y: Math.max(0, Math.min(95, newY)) }
                : el
        ));
    }, [dragging, elements, onElementsChange, scale]);

    const handleMouseUp = useCallback(() => setDragging(null), []);

    const addElement = (typeDef) => {
        const newElem = {
            id:            `elem_${Date.now()}`,
            type:          typeDef.type,
            content:       typeDef.defaultContent,
            x:             50,
            y:             10 + elements.length * 8,
            fontSize:      typeDef.fontSize  || 16,
            fontWeight:    typeDef.fontWeight || 'normal',
            color:         typeDef.color     || '#000000',
            textAlign:     'center',
            w:             typeDef.w,
            h:             typeDef.h,
            logoWidthPct:  typeDef.logoWidthPct,
            isImage:       typeDef.isImage,
            isSignature:   typeDef.isSignature,
            signatoryName: typeDef.isSignature ? 'Nama Penandatangan' : undefined,
            signatoryTitle:typeDef.isSignature ? 'Jabatan'            : undefined,
            signatureImg:  typeDef.isSignature ? ''                   : undefined,
        };
        onElementsChange([...elements, newElem]);
        setSelected(newElem.id);
    };

    const updateSelected = (key, value) => {
        onElementsChange(elements.map(el => el.id === selected ? { ...el, [key]: value } : el));
    };

    const deleteSelected = () => {
        onElementsChange(elements.filter(el => el.id !== selected));
        setSelected(null);
    };

    const handleImageFileChange = (e, field) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const localUrl = URL.createObjectURL(file);
        onElementsChange(elements.map(el =>
            el.id === selected ? { ...el, [field]: localUrl, _localFile: file } : el
        ));
        e.target.value = '';
    };

    const selectedElem = elements.find(el => el.id === selected);

    const bgStyle = {
        backgroundColor: '#FFFFFF',
        backgroundImage: template?.background_preview_url
            ? `url(${template.background_preview_url})`
            : template?.background_url
                ? `url(${template.background_url})`
                : 'none',
        backgroundSize:     'cover',
        backgroundPosition: 'center',
    };

    return (
        <div className="flex gap-4 flex-col lg:flex-row">

            {/* ── Left: Element Palette ── */}
            <div className="w-full lg:w-48 shrink-0">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Tambah Elemen</p>
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                    {ELEMENT_TYPES.map(t => (
                        <button
                            key={t.type}
                            onClick={() => addElement(t)}
                            className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 transition-colors text-left"
                        >
                            <span className="text-base leading-none">{t.icon}</span>
                            {t.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* ── Center: Canvas ── */}
            <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Preview Canvas</p>
                <div className="overflow-hidden border border-gray-300 rounded-xl shadow-inner bg-gray-100 p-2">
                    <div
                        ref={containerRef}
                        style={{ width: '100%', height: CANVAS_H * scale, position: 'relative', overflow: 'hidden' }}
                        onMouseMove={handleMouseMove}
                        onMouseUp={handleMouseUp}
                        onMouseLeave={handleMouseUp}
                    >
                        {/* Full-size inner canvas, scaled down */}
                        <div
                            ref={canvasRef}
                            className="absolute top-0 left-0 select-none"
                            style={{
                                width: CANVAS_W,
                                height: CANVAS_H,
                                transform: `scale(${scale})`,
                                transformOrigin: 'top left',
                                cursor: 'default',
                                ...bgStyle,
                            }}
                            onClick={() => setSelected(null)}
                        >
                            {elements.map(el => {
                                const isSelected     = selected === el.id;
                                const displayContent = resolveContent(el.type, el.content, sampleData);
                                const leftPx         = (el.x / 100) * CANVAS_W;
                                const topPx          = (el.y / 100) * CANVAS_H;
                                const selRing        = isSelected ? 'ring-2 ring-indigo-500' : '';

                                /* ── Logo ── */
                                if (el.isImage) {
                                    const wPx = ((el.logoWidthPct || 15) / 100) * CANVAS_W;
                                    return (
                                        <div
                                            key={el.id}
                                            className={`absolute cursor-move ${selRing}`}
                                            style={{ left: leftPx, top: topPx, width: wPx, transform: 'translate(-50%, -50%)' }}
                                            onMouseDown={e => handleMouseDown(e, el.id)}
                                            onClick={e => e.stopPropagation()}
                                        >
                                            {el.content ? (
                                                <img src={el.content} alt="logo" className="w-full h-auto object-contain" draggable={false} />
                                            ) : (
                                                <div
                                                    className="flex items-center justify-center bg-gray-200 border-2 border-dashed border-gray-400 rounded text-gray-500"
                                                    style={{ width: wPx, height: wPx * 0.6 }}
                                                >
                                                    <span style={{ fontSize: 14 }}>Logo</span>
                                                </div>
                                            )}
                                        </div>
                                    );
                                }

                                /* ── Signature Block ── */
                                if (el.isSignature) {
                                    const wPx = ((el.logoWidthPct || 20) / 100) * CANVAS_W;
                                    const fs  = el.fontSize || 14;
                                    const clr = el.color    || '#1a1a1a';
                                    return (
                                        <div
                                            key={el.id}
                                            className={`absolute cursor-move ${selRing}`}
                                            style={{ left: leftPx, top: topPx, width: wPx, transform: 'translate(-50%, -50%)', textAlign: el.textAlign || 'center' }}
                                            onMouseDown={e => handleMouseDown(e, el.id)}
                                            onClick={e => e.stopPropagation()}
                                        >
                                            {el.signatureImg ? (
                                                <img
                                                    src={el.signatureImg}
                                                    alt="tanda tangan"
                                                    style={{ width: '100%', height: 60, objectFit: 'contain', marginBottom: 4 }}
                                                    draggable={false}
                                                />
                                            ) : (
                                                <div style={{ height: 60, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 4 }}>
                                                    <span style={{ fontSize: 11, color: '#9ca3af', fontStyle: 'italic' }}>[ tanda tangan ]</span>
                                                </div>
                                            )}
                                            <div style={{ borderBottom: `1.5px solid ${clr}`, marginBottom: 4 }} />
                                            <div style={{ fontSize: fs, fontWeight: el.fontWeight || 'bold', color: clr, lineHeight: 1.3 }}>
                                                {el.signatoryName || 'Nama Penandatangan'}
                                            </div>
                                            <div style={{ fontSize: Math.max(10, fs - 2), fontWeight: 'normal', color: clr, opacity: 0.75, lineHeight: 1.3 }}>
                                                {el.signatoryTitle || 'Jabatan'}
                                            </div>
                                        </div>
                                    );
                                }

                                /* ── Text Elements ── */
                                const textWidth = ((el.w || 80) / 100) * CANVAS_W;
                                return (
                                    <div
                                        key={el.id}
                                        className={`absolute cursor-move whitespace-pre-wrap ${isSelected ? 'outline outline-2 outline-indigo-500 outline-offset-1' : ''}`}
                                        style={{
                                            left:       leftPx,
                                            top:        topPx,
                                            width:      textWidth,
                                            transform:  'translate(-50%, -50%)',
                                            fontSize:   el.fontSize   || 16,
                                            fontWeight: el.fontWeight || 'normal',
                                            color:      el.color      || '#000000',
                                            textAlign:  el.textAlign  || 'center',
                                            lineHeight: 1.3,
                                            userSelect: 'none',
                                        }}
                                        onMouseDown={e => handleMouseDown(e, el.id)}
                                        onClick={e => e.stopPropagation()}
                                    >
                                        {displayContent}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Right: Properties Panel ── */}
            <div className="w-full lg:w-56 shrink-0">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Properti</p>

                {selectedElem ? (
                    <div className="bg-white border border-gray-200 rounded-xl p-3 space-y-3 max-h-[70vh] overflow-y-auto">

                        {/* Header */}
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-gray-700 capitalize">
                                {selectedElem.type.replace(/_/g, ' ')}
                            </span>
                            <button onClick={deleteSelected} className="p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Static text content */}
                        {selectedElem.type === 'static_text' && (
                            <div>
                                <label className="block text-xs text-gray-500 mb-1">Teks</label>
                                <textarea
                                    value={selectedElem.content}
                                    onChange={e => updateSelected('content', e.target.value)}
                                    className="w-full text-xs border border-gray-200 rounded-lg p-2 resize-none focus:outline-none focus:border-indigo-400"
                                    rows={2}
                                />
                            </div>
                        )}

                        {/* Logo image upload + width */}
                        {selectedElem.isImage && (
                            <>
                                <input ref={logoInputRef} type="file" accept="image/*" className="hidden"
                                    onChange={e => handleImageFileChange(e, 'content')} />
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Gambar Logo</label>
                                    <button
                                        onClick={() => logoInputRef.current?.click()}
                                        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg hover:bg-indigo-100 transition-colors"
                                    >
                                        <Upload className="w-3.5 h-3.5" />
                                        {selectedElem.content ? 'Ganti Gambar' : 'Pilih Gambar'}
                                    </button>
                                    {selectedElem.content && (
                                        <img src={selectedElem.content} alt="preview"
                                            className="w-full h-16 object-contain rounded border border-gray-200 bg-gray-50 mt-2" />
                                    )}
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Lebar Logo (%)</label>
                                    <div className="flex items-center gap-2">
                                        <input type="range" min={5} max={80} step={1}
                                            value={selectedElem.logoWidthPct || 15}
                                            onChange={e => updateSelected('logoWidthPct', Number(e.target.value))}
                                            className="flex-1" />
                                        <span className="text-xs font-mono text-gray-600 w-8 text-right">
                                            {selectedElem.logoWidthPct || 15}%
                                        </span>
                                    </div>
                                </div>
                            </>
                        )}

                        {/* Signature block fields */}
                        {selectedElem.isSignature && (
                            <>
                                <input ref={sigInputRef} type="file" accept="image/*" className="hidden"
                                    onChange={e => handleImageFileChange(e, 'signatureImg')} />
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Gambar Tanda Tangan</label>
                                    <button
                                        onClick={() => sigInputRef.current?.click()}
                                        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg hover:bg-indigo-100 transition-colors"
                                    >
                                        <Upload className="w-3.5 h-3.5" />
                                        {selectedElem.signatureImg ? 'Ganti Gambar' : 'Pilih Gambar'}
                                    </button>
                                    {selectedElem.signatureImg && (
                                        <img src={selectedElem.signatureImg} alt="sig preview"
                                            className="w-full h-12 object-contain rounded border border-gray-200 bg-gray-50 mt-2" />
                                    )}
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Nama Penandatangan</label>
                                    <input
                                        type="text"
                                        value={selectedElem.signatoryName || ''}
                                        onChange={e => updateSelected('signatoryName', e.target.value)}
                                        placeholder="Nama Penandatangan"
                                        className="w-full text-xs border border-gray-200 rounded-lg p-2 focus:outline-none focus:border-indigo-400"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Jabatan</label>
                                    <input
                                        type="text"
                                        value={selectedElem.signatoryTitle || ''}
                                        onChange={e => updateSelected('signatoryTitle', e.target.value)}
                                        placeholder="Jabatan / Posisi"
                                        className="w-full text-xs border border-gray-200 rounded-lg p-2 focus:outline-none focus:border-indigo-400"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Lebar Blok (%)</label>
                                    <div className="flex items-center gap-2">
                                        <input type="range" min={10} max={60} step={1}
                                            value={selectedElem.logoWidthPct || 20}
                                            onChange={e => updateSelected('logoWidthPct', Number(e.target.value))}
                                            className="flex-1" />
                                        <span className="text-xs font-mono text-gray-600 w-8 text-right">
                                            {selectedElem.logoWidthPct || 20}%
                                        </span>
                                    </div>
                                </div>
                            </>
                        )}

                        {/* Font size — shown for all except logo */}
                        {!selectedElem.isImage && (
                            <div>
                                <label className="block text-xs text-gray-500 mb-1">Ukuran Font (px)</label>
                                <FontSizeInput
                                    key={selected}
                                    value={selectedElem.fontSize || 16}
                                    onChange={v => updateSelected('fontSize', v)}
                                />
                            </div>
                        )}

                        {/* Color */}
                        <div>
                            <label className="block text-xs text-gray-500 mb-1">Warna</label>
                            <div className="flex items-center gap-2">
                                <input type="color"
                                    value={selectedElem.color || '#000000'}
                                    onChange={e => updateSelected('color', e.target.value)}
                                    className="w-8 h-8 rounded border border-gray-200 cursor-pointer" />
                                <input type="text"
                                    value={selectedElem.color || '#000000'}
                                    onChange={e => updateSelected('color', e.target.value)}
                                    className="flex-1 text-xs border border-gray-200 rounded-lg p-2 focus:outline-none focus:border-indigo-400 font-mono" />
                            </div>
                        </div>

                        {/* Font weight — text & signature only */}
                        {!selectedElem.isImage && (
                            <div>
                                <label className="block text-xs text-gray-500 mb-1">Font Weight</label>
                                <select
                                    value={selectedElem.fontWeight || 'normal'}
                                    onChange={e => updateSelected('fontWeight', e.target.value)}
                                    className="w-full text-xs border border-gray-200 rounded-lg p-2 focus:outline-none focus:border-indigo-400"
                                >
                                    <option value="normal">Normal</option>
                                    <option value="600">Semibold</option>
                                    <option value="bold">Bold</option>
                                    <option value="800">Extrabold</option>
                                </select>
                            </div>
                        )}

                        {/* Position */}
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="block text-xs text-gray-500 mb-1">Posisi X (%)</label>
                                <input type="number"
                                    value={Math.round(selectedElem.x)}
                                    onChange={e => updateSelected('x', Number(e.target.value))}
                                    className="w-full text-xs border border-gray-200 rounded-lg p-2 focus:outline-none focus:border-indigo-400"
                                    min={0} max={100} />
                            </div>
                            <div>
                                <label className="block text-xs text-gray-500 mb-1">Posisi Y (%)</label>
                                <input type="number"
                                    value={Math.round(selectedElem.y)}
                                    onChange={e => updateSelected('y', Number(e.target.value))}
                                    className="w-full text-xs border border-gray-200 rounded-lg p-2 focus:outline-none focus:border-indigo-400"
                                    min={0} max={100} />
                            </div>
                        </div>

                    </div>
                ) : (
                    <div className="bg-gray-50 border border-dashed border-gray-200 rounded-xl p-4 text-center text-xs text-gray-400">
                        Klik elemen pada canvas untuk mengedit propertinya
                    </div>
                )}
            </div>
        </div>
    );
};
