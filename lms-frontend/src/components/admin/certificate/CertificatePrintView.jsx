import React from 'react';

const CANVAS_W = 960;
const CANVAS_H = 540;

function resolveContent(type, content, participant, template) {
    const now = new Date();
    const dateStr = now.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    if (type === 'participant_name') return participant.name || '';
    if (type === 'certificate_number') return participant.certificate_number || '';
    if (type === 'date') return participant.issued_at
        ? new Date(participant.issued_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
        : dateStr;
    if (type === 'event_title') return template.event_name || template.name || '';
    if (type === 'organization') return participant.organization || template.organization || '';
    return content || '';
}

function renderElement(el, participant, template) {
    const content = resolveContent(el.type, el.content, participant, template);

    if (el.isDivider) {
        return (
            <div key={el.id} style={{
                position: 'absolute',
                left: `${el.x}%`,
                top: `${el.y}%`,
                width: `${el.w || 60}%`,
                transform: 'translate(-50%, -50%)',
            }}>
                <div style={{ height: el.h || 3, backgroundColor: el.color || '#d1d5db' }} />
            </div>
        );
    }

    if (el.isImage) {
        if (!el.content) return null;
        return (
            <div key={el.id} style={{
                position: 'absolute',
                left: `${el.x}%`,
                top: `${el.y}%`,
                width: `${el.logoWidthPct || 15}%`,
                transform: 'translate(-50%, -50%)',
            }}>
                <img src={el.content} alt="logo" style={{ width: '100%', height: 'auto', objectFit: 'contain' }} />
            </div>
        );
    }

    if (el.isSignature) {
        const fs = el.fontSize || 14;
        const clr = el.color || '#1a1a1a';
        return (
            <div key={el.id} style={{
                position: 'absolute',
                left: `${el.x}%`,
                top: `${el.y}%`,
                width: `${el.logoWidthPct || 20}%`,
                transform: 'translate(-50%, -50%)',
                textAlign: el.textAlign || 'center',
            }}>
                {el.signatureImg ? (
                    <img
                        src={el.signatureImg}
                        alt="tanda tangan"
                        style={{ width: '100%', height: 60, objectFit: 'contain', marginBottom: 4 }}
                    />
                ) : (
                    <div style={{ height: 60 }} />
                )}
                <div style={{ borderBottom: `1.5px solid ${clr}`, marginBottom: 4 }} />
                <div style={{
                    fontSize: `${fs}px`,
                    fontWeight: el.fontWeight || 'bold',
                    color: clr,
                    lineHeight: 1.3,
                }}>
                    {el.signatoryName || 'Nama Penandatangan'}
                </div>
                <div style={{
                    fontSize: `${Math.max(10, fs - 2)}px`,
                    fontWeight: 'normal',
                    color: clr,
                    opacity: 0.75,
                    lineHeight: 1.3,
                }}>
                    {el.signatoryTitle || 'Jabatan'}
                </div>
            </div>
        );
    }

    return (
        <div key={el.id} style={{
            position: 'absolute',
            left: `${el.x}%`,
            top: `${el.y}%`,
            width: `${el.w || 80}%`,
            transform: 'translate(-50%, -50%)',
            fontSize: `${el.fontSize || 16}px`,
            fontWeight: el.fontWeight || 'normal',
            color: el.color || '#000000',
            textAlign: el.textAlign || 'center',
            lineHeight: 1.3,
            fontFamily: 'inherit',
            whiteSpace: 'pre-wrap',
        }}>
            {content}
        </div>
    );
}

export const CertificatePrintView = React.forwardRef(({ template, participant }, ref) => {
    if (!template || !participant) return null;
    const elements = template.elements || [];

    const bgStyle = {
        backgroundColor: template.background_color || '#FFFFFF',
        backgroundImage: template.background_url ? `url(${template.background_url})` : 'none',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
    };

    return (
        <div
            ref={ref}
            style={{
                width: `${CANVAS_W}px`,
                height: `${CANVAS_H}px`,
                position: 'relative',
                overflow: 'hidden',
                ...bgStyle,
                pageBreakAfter: 'always',
            }}
        >
            {elements.map(el => renderElement(el, participant, template))}
        </div>
    );
});

CertificatePrintView.displayName = 'CertificatePrintView';
