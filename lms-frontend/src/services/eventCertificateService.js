import api from './api';

export const eventCertificateService = {
    // Templates
    getTemplates: () => api.get('/event-certificates/templates').then(r => r.data),
    getTemplate: (id) => api.get(`/event-certificates/templates/${id}`).then(r => r.data),
    createTemplate: (data) => api.post('/event-certificates/templates', data).then(r => r.data),
    updateTemplate: (id, data) => api.put(`/event-certificates/templates/${id}`, data).then(r => r.data),
    deleteTemplate: (id) => api.delete(`/event-certificates/templates/${id}`).then(r => r.data),

    // Participants
    getParticipants: (templateId) => api.get(`/event-certificates/templates/${templateId}/participants`).then(r => r.data),
    addParticipant: (templateId, data) => api.post(`/event-certificates/templates/${templateId}/participants`, data).then(r => r.data),
    bulkAddParticipants: (templateId, participants) =>
        api.post(`/event-certificates/templates/${templateId}/participants/bulk`, { participants }).then(r => r.data),
    deleteParticipant: (templateId, participantId) =>
        api.delete(`/event-certificates/templates/${templateId}/participants/${participantId}`).then(r => r.data),
    deleteAllParticipants: (templateId) =>
        api.delete(`/event-certificates/templates/${templateId}/participants`).then(r => r.data),

    // Grading Schema
    getGradingItems: (templateId) => api.get(`/event-certificates/templates/${templateId}/grading-items`).then(r => r.data),
    addGradingItem: (templateId, data) => api.post(`/event-certificates/templates/${templateId}/grading-items`, data).then(r => r.data),
    bulkAddGradingItems: (templateId, items) =>
        api.post(`/event-certificates/templates/${templateId}/grading-items/bulk`, { items }).then(r => r.data),
    updateGradingItem: (templateId, itemId, data) =>
        api.put(`/event-certificates/templates/${templateId}/grading-items/${itemId}`, data).then(r => r.data),
    deleteGradingItem: (templateId, itemId) =>
        api.delete(`/event-certificates/templates/${templateId}/grading-items/${itemId}`).then(r => r.data),
    deleteAllGradingItems: (templateId) =>
        api.delete(`/event-certificates/templates/${templateId}/grading-items`).then(r => r.data),

    // Per-Participant Grading Scores
    getParticipantScores: (templateId, participantId) =>
        api.get(`/event-certificates/templates/${templateId}/participants/${participantId}/scores`).then(r => r.data),
    saveParticipantScores: (templateId, participantId, scores) =>
        api.post(`/event-certificates/templates/${templateId}/participants/${participantId}/scores`, { scores }).then(r => r.data),

    // Asset Upload
    uploadAsset: (file, type) => {
        const form = new FormData();
        form.append('file', file);
        form.append('type', type);
        return api.post('/event-certificates/upload-asset', form, {
            headers: { 'Content-Type': 'multipart/form-data' },
        }).then(r => r.data);
    },
};
