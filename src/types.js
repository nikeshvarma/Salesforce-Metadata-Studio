/**
 * Metadata types: readable names and which ones live in folders.
 * Shared by the extension (Node) and the page (browser).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MSTypes = api;
})(typeof self !== 'undefined' ? self : this, function () {
  // Names people use in Setup, where the API name reads badly.
  const LABELS = {
    ApexClass: 'Apex class', ApexTrigger: 'Apex trigger', ApexPage: 'Visualforce page', ApexComponent: 'Visualforce component',
    ApexTestSuite: 'Apex test suite', AuraDefinitionBundle: 'Aura component', LightningComponentBundle: 'Lightning web component',
    FlexiPage: 'Lightning page', CustomObject: 'Custom object', CustomField: 'Custom field', CustomMetadata: 'Custom metadata record',
    CustomLabel: 'Custom label', CustomLabels: 'Custom labels', CustomTab: 'Tab', CustomApplication: 'App', CustomPermission: 'Custom permission',
    CustomNotificationType: 'Custom notification type', CustomObjectTranslation: 'Object translation', CustomSite: 'Site',
    Layout: 'Page layout', WebLink: 'Button or link', BusinessProcess: 'Sales or support process', GlobalValueSet: 'Global value set',
    StandardValueSet: 'Standard value set', PermissionSet: 'Permission set', PermissionSetGroup: 'Permission set group',
    ExperienceBundle: 'Experience bundle', DigitalExperienceBundle: 'Digital experience bundle', FlowDefinition: 'Flow definition',
    EmailTemplate: 'Email template', ReportType: 'Report type', StaticResource: 'Static resource', NamedCredential: 'Named credential',
    ExternalCredential: 'External credential', RemoteSiteSetting: 'Remote site setting', CspTrustedSite: 'CSP trusted site',
    ConnectedApp: 'Connected app', ExternalClientApplication: 'External client app', MatchingRule: 'Matching rule', DuplicateRule: 'Duplicate rule',
    SharingRules: 'Sharing rules', SharingCriteriaRule: 'Sharing criteria rule', SharingOwnerRule: 'Sharing owner rule',
    WorkflowRule: 'Workflow rule', WorkflowFieldUpdate: 'Workflow field update', WorkflowAlert: 'Workflow email alert',
    WorkflowOutboundMessage: 'Workflow outbound message', WorkflowTask: 'Workflow task', AssignmentRule: 'Assignment rule',
    AssignmentRules: 'Assignment rules', AutoResponseRule: 'Auto-response rule', EscalationRule: 'Escalation rule',
    QuickAction: 'Quick action', ListView: 'List view', RecordType: 'Record type', ValidationRule: 'Validation rule',
    CompactLayout: 'Compact layout', FieldSet: 'Field set', PathAssistant: 'Path', LightningMessageChannel: 'Lightning message channel',
    PlatformEventChannel: 'Platform event channel', ApprovalProcess: 'Approval process'
  };

  // Folder-based types and the folder types that hold them (Metadata API "Folder" docs).
  // EmailFolder holds Classic templates, EmailTemplateFolder Lightning ones.
  const FOLDERS = {
    Report: ['ReportFolder'],
    Dashboard: ['DashboardFolder'],
    Document: ['DocumentFolder'],
    EmailTemplate: ['EmailFolder', 'EmailTemplateFolder']
  };
  // Folders that exist without being listed as folders.
  const BUILT_IN_FOLDERS = { Report: ['unfiled$public'], EmailTemplate: ['unfiled$public'] };

  /** "ApexClass" -> "Apex class", "CMSConnectSource" -> "CMS connect source". */
  function label(type) {
    if (LABELS[type]) return LABELS[type];
    const words = String(type).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').split(' ');
    return words.map((w, i) => i === 0 || /^[A-Z0-9]{2,}$/.test(w) ? w : w.toLowerCase()).join(' ');
  }

  /** The label for one component: a folder shows as "Report folder". */
  function labelFor(type, isFolder) {
    return isFolder ? label(type) + ' folder' : label(type);
  }

  return { label, labelFor, FOLDERS, BUILT_IN_FOLDERS };
});
