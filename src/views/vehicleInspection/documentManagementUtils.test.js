/* global describe, expect, it */
import {
  buildDocumentManagementUrl, DOCUMENT_SCOPES, getDocumentTemplateCode, getSignatureSlots
} from './documentManagementUtils';

describe('document management scope', () => {
  it('uses only the approved route identifiers in document URLs', () => {
    expect(buildDocumentManagementUrl({
      scope: DOCUMENT_SCOPES.FACTORY,
      cycleId: 'cycle 1',
      factoryId: 'factory/2',
      records: [{ inspectionId: 'must-not-be-in-url' }]
    })).toBe('/app/vehicle-inspection/documents?scope=factory&cycleId=cycle+1&factoryId=factory%2F2');
  });

  it('maps the approved document forms and signature positions', () => {
    expect(getDocumentTemplateCode(DOCUMENT_SCOPES.INDIVIDUAL)).toBe('F-MA-003 Rev.05');
    expect(getDocumentTemplateCode(DOCUMENT_SCOPES.CYCLE)).toBe('F-MA-008');
    expect(getSignatureSlots(DOCUMENT_SCOPES.INDIVIDUAL)).toHaveLength(2);
    expect(getSignatureSlots(DOCUMENT_SCOPES.FACTORY)).toHaveLength(3);
    expect(getSignatureSlots(DOCUMENT_SCOPES.CYCLE)).toHaveLength(3);
  });
});
