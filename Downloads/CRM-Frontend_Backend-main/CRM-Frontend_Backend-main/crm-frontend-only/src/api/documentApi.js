import client, { downloadBlob, unwrap, unwrapPage } from './axiosClient';

const normalizeDocument = (document, typeNames = new Map()) => ({
  ...document,
  fileName: document.fileName ?? document.originalFilename,
  verificationStatus: document.verificationStatus ?? document.status,
  documentType: document.documentType ?? document.documentTypeName ??
    typeNames.get(String(document.documentTypeId)) ??
    (document.documentTypeId ? 'Document type ID ' + document.documentTypeId : null),
});

export const documentApi = {
  types: () => unwrap(client.get('/master/document-types')),
  queue: (filters = {}) => unwrapPage(client.get('/documents', { params: filters })),
  verify: (id) => unwrap(client.patch(`/documents/${id}/verify`)),
  reject: (id, reason) => unwrap(client.patch(`/documents/${id}/reject`, { reason })),
  download: (id) => downloadBlob(`/documents/${id}/download`, {}, `document-${id}`),
  listForApplication: async (id) => {
    const [documents, types] = await Promise.all([
      unwrap(client.get('/applications/' + id + '/documents')),
      unwrap(client.get('/master/document-types')),
    ]);
    const typeNames = new Map(types.map((type) => [String(type.id), type.name]));
    return documents.map((document) => normalizeDocument(document, typeNames));
  },
  upload: async (applicationId, documentTypeId, file) => {
    const form = new FormData();
    form.append('documentTypeId', String(documentTypeId));
    form.append('file', file);
    const response = await client.post(
      '/applications/' + applicationId + '/documents',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return normalizeDocument(response.data?.data ?? response.data);
  },
};
