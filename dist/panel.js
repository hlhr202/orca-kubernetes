"use strict";
(() => {
  // src/protocol.ts
  var MAX_REQUEST_BYTES = 60 * 1024;
  var MAX_RESPONSE_BYTES = 820 * 1024;
  var MAX_PUSH_BATCH_BYTES = 180 * 1024;
  var COMMAND_IDS = {
    refresh: "kubernetes.refresh",
    switchContext: "kubernetes.switchContext",
    toggleReadOnly: "kubernetes.toggleReadOnly",
    clearCache: "kubernetes.clearCache",
    showPortForwards: "kubernetes.showPortForwards"
  };
  var DEFAULT_PLUGIN_SETTINGS = Object.freeze({
    kubeconfigPath: "",
    kubectlPath: "",
    helmPath: "",
    readOnlyMode: false,
    suppressKubeconfigWarnings: false,
    autoRefreshSeconds: 0,
    enableWatchStream: true,
    statusBarEnabled: true,
    notifyOnWorkloadFailure: false
  });
  var PLUGIN_SETTING_KEYS = Object.freeze([
    "kubeconfigPath",
    "kubectlPath",
    "helmPath",
    "readOnlyMode",
    "suppressKubeconfigWarnings",
    "autoRefreshSeconds",
    "enableWatchStream",
    "statusBarEnabled",
    "notifyOnWorkloadFailure"
  ]);
  var PHASE2_OPS = Object.freeze([
    "inspect.load",
    "inspect.get",
    "inspect.describe",
    "inspect.clusterInfo",
    "inspect.explain",
    "inspect.loadConfigKey",
    "logs.targets",
    "logs.start",
    "logs.catchup",
    "logs.stop",
    "events.list",
    "events.follow",
    "watch.add",
    "watch.delete",
    "watch.list"
  ]);
  var PHASE3_OPS = Object.freeze([
    "mutations.uploadChunk",
    "mutations.previewMultiDoc",
    "mutations.apply",
    "mutations.create",
    "mutations.delete",
    "mutations.applyMultiDoc",
    "mutations.createMultiDoc",
    "mutations.deleteMultiDoc",
    "mutations.scale",
    "mutations.expose",
    "mutations.runCronJobNow",
    "mutations.addConfigKey",
    "mutations.deleteConfigKey",
    "mutations.deleteNamespace",
    "kubeconfig.setPaths",
    "kubeconfig.useContext",
    "kubeconfig.useNamespace",
    "kubeconfig.planDeleteContext",
    "kubeconfig.deleteContext",
    "kubeconfig.merge",
    "kubeconfig.save"
  ]);
  var MAX_UPLOAD_CHUNK_BYTES = 60 * 1024;
  function errorResponse(code, message, details, identityEpoch) {
    const error = details ? { code, message, details } : { code, message };
    return identityEpoch ? { ok: false, error, identityEpoch } : { ok: false, error };
  }

  // src/shared/locales/en.ts
  var EN_MESSAGES = {
    "app.title": "Kubernetes",
    "app.clusters": "Clusters",
    "app.readOnly": "Read-Only",
    "app.readOnlyEnabled": "Read-Only Mode enabled",
    "app.readOnlyDisabled": "Read-Only Mode disabled",
    "app.readyTitle": "Kubernetes Explorer Ready",
    "app.readyDesc": "Select a context, group, or resource in the Clusters tree to inspect.",
    "app.noContextsTitle": "No Kubernetes Contexts Found",
    "app.noContextsDesc": "Configure kubeconfigPath in Settings or set KUBECONFIG to browse clusters.",
    "app.bootstrapUnavailable": "Worker Bootstrap Unavailable",
    "app.retry": "Retry",
    "app.dismiss": "Dismiss",
    "app.backToClusters": "Clusters",
    "app.cacheCleared": "Cleared {0} cached entries.",
    "app.refreshed": "Explorer refreshed.",
    "app.switchContextPrompt": "Switch active Kubernetes context",
    "app.contextSwitched": 'Active context switched to "{0}".',
    "app.noOtherContexts": "No other contexts available to switch.",
    "toolbar.refreshExplorer": "Refresh Explorer",
    "toolbar.collapseAll": "Collapse All",
    "action.refreshBranch": "Refresh Branch",
    "action.copyName": "Copy Name",
    "action.showInfo": "Show Info",
    "action.loadMore": "Load more",
    "action.load": "Load",
    "action.get": "Get",
    "action.describe": "Describe",
    "action.describeRefresh": "Describe Refresh",
    "action.loadConfigKey": "Load Key Value",
    "action.logs": "Logs",
    "action.showEvents": "Show Events",
    "action.followEvents": "Follow Events",
    "action.explain": "Explain",
    "action.clusterInfo": "Cluster Info",
    "action.addWatch": "Add Watch",
    "action.deleteWatch": "Delete Watch",
    "toast.copied": 'Copied "{0}"',
    "toast.copyFailed": "Copy failed",
    "toast.loadFailed": "Failed to load {0}: {1}",
    "toast.branchTruncated": "Result truncated to stay within Orca IPC response budget.",
    "tree.ariaLabel": "Kubernetes Clusters Explorer",
    "tree.empty": "No Kubernetes contexts discovered.",
    "tree.loading": "Loading...",
    "tree.noItems": "No items",
    "tree.failed": "Failed to load",
    "tree.stale": "stale",
    "tree.activeBadge": "active",
    "tree.loadMore": "Load more...",
    "tree.invalidSelector": "No matching Pods (invalid or empty selector)",
    "info.tabSummary": "Info",
    "info.loading": "Loading resource details...",
    "info.loadFailed": "Failed to load resource info",
    "info.fieldContext": "Context",
    "info.fieldCluster": "Cluster",
    "info.fieldServer": "API Server",
    "info.fieldNamespace": "Namespace",
    "info.fieldKind": "Kind",
    "info.fieldName": "Name",
    "info.fieldApiVersion": "API Version",
    "info.fieldUid": "UID",
    "info.fieldResourceVersion": "Resource Version",
    "info.fieldStatus": "Status",
    "info.fieldCreated": "Created",
    "info.fieldScope": "Scope",
    "info.fieldNode": "Node",
    "info.fieldPodIp": "Pod IP",
    "info.fieldReady": "Ready",
    "info.fieldReplicas": "Replicas",
    "info.fieldServiceType": "Type",
    "info.fieldClusterIp": "Cluster IP",
    "info.fieldPorts": "Ports",
    "info.fieldChart": "Chart",
    "info.fieldAppVersion": "App Version",
    "info.fieldRevision": "Revision",
    "info.fieldUpdated": "Updated",
    "info.fieldKey": "Key",
    "info.fieldSource": "Kubeconfig Source",
    "info.warningsTitle": "Warnings",
    "info.secretValuesHidden": "Secret values are never exposed in tree listings.",
    "warning.bannerTitle": "Kubeconfig Warnings ({0})",
    "statusBar.noContext": "Kubernetes",
    "statusBar.tooltipContext": "Context: {0}",
    "statusBar.tooltipNamespace": "Namespace: {0}",
    "statusBar.tooltipMode": "Mode: {0}",
    "statusBar.modeReadOnly": "Read-Only",
    "statusBar.modeReadWrite": "Read/Write",
    "inspector.tabYaml": "YAML",
    "inspector.tabGet": "Get",
    "inspector.tabDescribe": "Describe",
    "inspector.tabKey": "Key",
    "inspector.tabLogs": "Logs",
    "inspector.tabEvents": "Events",
    "inspector.tabExplain": "Explain",
    "inspector.tabClusterInfo": "Cluster Info",
    "inspector.tabWatches": "Watches",
    "inspector.refresh": "Refresh",
    "inspector.copy": "Copy",
    "inspector.export": "Save As...",
    "inspector.wrap": "Word Wrap",
    "inspector.formatYaml": "YAML",
    "inspector.formatJson": "JSON",
    "inspector.secretMaskedNotice": "Secret values are masked in manifest view. Inspect an individual key under the Secret to view its decoded content.",
    "inspector.resourceChanged": "Target resource was replaced (UID changed). Reload explicitly to view the new object.",
    "inspector.unsavedDraftTitle": "Discard Unsaved Draft?",
    "inspector.unsavedDraftMessage": "You have unsaved edits in this document. Refreshing from the cluster will discard your draft.",
    "inspector.discardAndRefresh": "Discard & Refresh",
    "inspector.exported": 'Exported "{0}".',
    "inspector.exportUnavailable": "File export is unavailable in this host environment.",
    "describe.useKubectl": "Use kubectl",
    "describe.sourceApi": "API",
    "describe.sourceKubectl": "kubectl",
    "describe.relatedEvents": "Related Events",
    "describe.noEvents": "No related events found.",
    "key.stateValue": "Value",
    "key.stateEmpty": "Empty",
    "key.stateAbsent": "Absent",
    "key.stateBinary": "Binary",
    "key.stateDecodeError": "Base64 Decode Error",
    "key.reveal": "Reveal",
    "key.mask": "Mask",
    "key.copyValue": "Copy Value",
    "key.maskedHint": "Value is masked by default. Click Reveal to inspect or Copy Value directly.",
    "key.bytes": "{0} bytes",
    "logs.pod": "Pod",
    "logs.container": "Container",
    "logs.tailLines": "Tail",
    "logs.sinceSeconds": "Since (s)",
    "logs.timestamps": "Timestamps",
    "logs.previous": "Previous",
    "logs.follow": "Follow",
    "logs.stop": "Stop",
    "logs.clear": "Clear",
    "logs.filterPlaceholder": "Filter log lines...",
    "logs.noTargets": "No pods or containers found for logs.",
    "logs.statusStreaming": "Streaming",
    "logs.statusEof": "EOF",
    "logs.statusTruncated": "Truncated",
    "logs.statusStopped": "Stopped",
    "logs.catApp": "app",
    "logs.catInit": "init",
    "logs.catEphemeral": "ephemeral",
    "events.follow": "Follow Events",
    "events.stopFollow": "Stop Following",
    "events.empty": "No events in this scope.",
    "events.expired": "Event stream expired (410 Gone); resyncing...",
    "events.colType": "Type",
    "events.colReason": "Reason",
    "events.colObject": "Object",
    "events.colCount": "Count",
    "events.colAge": "Last Seen",
    "events.colMessage": "Message",
    "explain.placeholder": "Field path (e.g. pod.spec.containers)",
    "explain.run": "Explain",
    "explain.noFields": "No nested fields.",
    "explain.required": "required",
    "clusterInfo.version": "Kubernetes Version",
    "clusterInfo.platform": "Platform",
    "clusterInfo.goVersion": "Go Version",
    "clusterInfo.server": "API Server",
    "clusterInfo.apiGroups": "API Groups",
    "clusterInfo.coreVersions": "Core API Versions",
    "watch.empty": "No active watches. Right-click a resource or branch and select Add Watch.",
    "watch.added": 'Watch started for "{0}".',
    "watch.deleted": "Watch removed.",
    "watch.recentChanges": "Recent Watch Updates",
    "watch.statusActive": "Active",
    "watch.statusReconnecting": "Reconnecting",
    "watch.statusResyncing": "Resyncing",
    "watch.statusExpired": "Expired",
    "watch.statusError": "Error",
    "watch.statusStopped": "Stopped",
    "toolbar.createResource": "Create Resource",
    "toolbar.multiDoc": "Apply / Create / Delete File",
    "toolbar.kubeconfig": "Kubeconfig Manager",
    "action.diff": "Diff",
    "action.apply": "Apply",
    "action.create": "Create",
    "action.delete": "Delete",
    "action.deleteNow": "Delete Now",
    "action.scale": "Scale",
    "action.expose": "Expose",
    "action.runCronJobNow": "Run CronJob Now",
    "action.addKey": "Add Key",
    "action.deleteKey": "Delete Key",
    "action.useContext": "Use Context",
    "action.deleteContext": "Delete Context",
    "action.useNamespace": "Use Namespace",
    "action.deleteNamespace": "Delete Namespace",
    "editor.modeLive": "Live",
    "editor.modeDraft": "Edit Draft",
    "editor.modeDiff": "Diff",
    "editor.saveDraft": "Save Draft",
    "editor.discardDraft": "Discard Draft",
    "editor.apply": "Apply",
    "editor.patchMode": "Patch Mode",
    "editor.patchMerge": "Merge",
    "editor.patchStrategic": "Strategic",
    "editor.patchServerSide": "Server-Side",
    "editor.dirtyBadge": "Unsaved draft",
    "editor.savedDraftBadge": "Draft saved (not applied)",
    "editor.draftSavedToast": "Draft saved locally. Click Apply to update the cluster.",
    "editor.noChanges": "Draft matches Live document (no changes).",
    "editor.readOnlyNotice": "Read-Only Mode is active. Write actions are disabled.",
    "editor.secretMaskedEditNotice": "Secret values are masked as [REDACTED] and preserved untouched on Apply. Use Add Key or Delete Key to modify Secret data.",
    "editor.applyConfirmTitle": "Apply Changes to Cluster?",
    "editor.applyConfirmMsg": 'Apply your draft manifest to "{0}" ({1} patch)?',
    "editor.applySuccess": 'Applied "{0}" successfully.',
    "editor.createTitle": "Create Kubernetes Resource",
    "editor.createDesc": 'Author or paste a Kubernetes YAML/JSON manifest to create in "{0}".',
    "editor.createSubmit": "Create",
    "multidoc.title": "Multi-Document YAML Operations",
    "multidoc.opApply": "Apply File",
    "multidoc.opCreate": "Create File",
    "multidoc.opDelete": "Delete File / URI",
    "multidoc.sourceYaml": "Paste / Edit YAML",
    "multidoc.sourcePath": "Local File Path",
    "multidoc.pathPlaceholder": "/path/to/manifests.yaml",
    "multidoc.yamlPlaceholder": "Paste one or more YAML documents separated by ---",
    "multidoc.preview": "Preview Documents",
    "multidoc.execute": "Execute Confirmed",
    "multidoc.deleteNow": "Delete Now (gracePeriodSeconds=0, not force-delete)",
    "multidoc.summary": "{0} document(s): {1} valid, {2} invalid",
    "multidoc.resultsSummary": "Completed: {0} succeeded, {1} failed",
    "multidoc.colIndex": "#",
    "multidoc.colKind": "Kind",
    "multidoc.colName": "Name",
    "multidoc.colNamespace": "Namespace",
    "multidoc.colStatus": "Status",
    "dialog.cancel": "Cancel",
    "dialog.confirm": "Confirm",
    "dialog.close": "Close",
    "dialog.deleteTitle": 'Delete {0} "{1}"?',
    "dialog.deleteNowTitle": 'Delete Now: {0} "{1}"?',
    "dialog.deleteMsg": 'This permanently deletes {0} "{1}" from the cluster.',
    "dialog.deleteNowMsg": 'Deletes {0} "{1}" with gracePeriodSeconds=0. This is NOT a force delete and will not strip finalizers.',
    "dialog.typeToConfirm": 'Type "{0}" to confirm:',
    "dialog.scaleTitle": 'Scale {0} "{1}"',
    "dialog.scaleReplicas": "Desired Replicas (0-10000)",
    "dialog.scaleSubmit": "Scale",
    "dialog.exposeTitle": 'Expose {0} "{1}"',
    "dialog.exposeServiceName": "Service Name",
    "dialog.exposePort": "Service Port (1-65535)",
    "dialog.exposeTargetPort": "Target Port (optional)",
    "dialog.exposeProtocol": "Protocol",
    "dialog.exposeServiceType": "Service Type",
    "dialog.exposeSubmit": "Create Service",
    "dialog.runCronTitle": 'Run CronJob "{0}" Now?',
    "dialog.runCronMsg": 'Creates a one-off manual Job from CronJob "{0}" spec.jobTemplate.',
    "dialog.runCronJobName": "Job Name (optional)",
    "dialog.runCronSubmit": "Run Now",
    "dialog.addKeyTitle": 'Add Key to {0} "{1}"',
    "dialog.addKeyName": "Key Name",
    "dialog.addKeyValue": "Value",
    "dialog.addKeySecretHint": "Secret value is masked and base64-encoded by the worker; never logged.",
    "dialog.addKeyOverwriteTitle": "Overwrite Existing Key?",
    "dialog.addKeyOverwriteMsg": 'Key "{0}" already exists in {1} "{2}". Overwrite its value while preserving all sibling keys?',
    "dialog.addKeySubmit": "Save Key",
    "dialog.deleteKeyTitle": 'Delete Key "{0}" from {1} "{2}"?',
    "dialog.deleteKeyMsg": 'Removes only key "{0}" while preserving all sibling keys.',
    "dialog.deleteNsTitle": 'Delete Namespace "{0}"?',
    "dialog.deleteNsMsg": 'Deleting Namespace "{0}" will terminate all resources inside it.',
    "dialog.deleteNsSteps": "Namespace Deletion Steps",
    "dialog.deleteCtxTitle": 'Delete Context "{0}"?',
    "dialog.deleteCtxLoading": "Checking shared cluster and user references...",
    "dialog.deleteCtxRemoveCluster": 'Also remove unshared cluster "{0}"',
    "dialog.deleteCtxRemoveUser": 'Also remove unshared user "{0}"',
    "dialog.deleteCtxSharedCluster": 'Cluster "{0}" is shared by: {1} (will be kept)',
    "dialog.deleteCtxSharedUser": 'User "{0}" is shared by: {1} (will be kept)',
    "kubeconfig.title": "Kubeconfig Manager",
    "kubeconfig.tabPaths": "Set Kubeconfig",
    "kubeconfig.tabMerge": "Merge into Kubeconfig",
    "kubeconfig.tabSave": "Save Kubeconfig",
    "kubeconfig.pathsDesc": "Ordered kubeconfig file paths stored in settings.kubeconfigPath (paths only, never file contents).",
    "kubeconfig.addPathPlaceholder": "/path/to/kubeconfig",
    "kubeconfig.addPath": "Add Path",
    "kubeconfig.savePaths": "Apply Paths",
    "kubeconfig.mergeDesc": "Paste kubeconfig YAML to merge into the target kubeconfig file.",
    "kubeconfig.targetPath": "Target File Path",
    "kubeconfig.overwriteConflicts": "Overwrite conflicting context/cluster/user names",
    "kubeconfig.mergeSubmit": "Merge Kubeconfig",
    "kubeconfig.saveDesc": "Save kubeconfig YAML atomically (mode 0600) to a local path.",
    "kubeconfig.allowOverwrite": "Allow overwriting an existing file",
    "kubeconfig.saveSubmit": "Save Kubeconfig",
    "kubeconfig.namespaceSwitched": 'Active namespace switched to "{0}".',
    "kubeconfig.namespaceUnchanged": 'Namespace "{0}" is already selected.'
  };

  // src/shared/locales/zh-cn.ts
  var ZH_CN_MESSAGES = {
    "app.title": "Kubernetes",
    "app.clusters": "Clusters",
    "app.readOnly": "\u53EA\u8BFB",
    "app.readOnlyEnabled": "\u5DF2\u542F\u7528\u53EA\u8BFB\u6A21\u5F0F",
    "app.readOnlyDisabled": "\u5DF2\u5173\u95ED\u53EA\u8BFB\u6A21\u5F0F",
    "app.readyTitle": "Kubernetes \u6D4F\u89C8\u5668\u5DF2\u5C31\u7EEA",
    "app.readyDesc": "\u5728 Clusters \u6811\u4E2D\u9009\u62E9\u4E0A\u4E0B\u6587\u3001\u5206\u7EC4\u6216\u8D44\u6E90\u4EE5\u67E5\u770B\u8BE6\u60C5\u3002",
    "app.noContextsTitle": "\u672A\u53D1\u73B0 Kubernetes \u4E0A\u4E0B\u6587",
    "app.noContextsDesc": "\u8BF7\u5728\u8BBE\u7F6E\u4E2D\u914D\u7F6E kubeconfigPath \u6216\u8BBE\u7F6E KUBECONFIG \u73AF\u5883\u53D8\u91CF\u4EE5\u6D4F\u89C8\u96C6\u7FA4\u3002",
    "app.bootstrapUnavailable": "Worker \u521D\u59CB\u5316\u4E0D\u53EF\u7528",
    "app.retry": "\u91CD\u8BD5",
    "app.dismiss": "\u5173\u95ED",
    "app.backToClusters": "Clusters",
    "app.cacheCleared": "\u5DF2\u6E05\u9664 {0} \u6761\u7F13\u5B58\u8BB0\u5F55\u3002",
    "app.refreshed": "\u5DF2\u5237\u65B0\u6D4F\u89C8\u5668\u3002",
    "app.switchContextPrompt": "\u5207\u6362\u5F53\u524D Kubernetes \u4E0A\u4E0B\u6587",
    "app.contextSwitched": '\u5F53\u524D\u4E0A\u4E0B\u6587\u5DF2\u5207\u6362\u4E3A "{0}"\u3002',
    "app.noOtherContexts": "\u6CA1\u6709\u53EF\u5207\u6362\u7684\u5176\u4ED6\u4E0A\u4E0B\u6587\u3002",
    "toolbar.refreshExplorer": "\u5237\u65B0\u6D4F\u89C8\u5668",
    "toolbar.collapseAll": "\u5168\u90E8\u6298\u53E0",
    "action.refreshBranch": "\u5237\u65B0\u5206\u652F",
    "action.copyName": "\u590D\u5236\u540D\u79F0",
    "action.showInfo": "\u663E\u793A\u4FE1\u606F",
    "action.loadMore": "\u52A0\u8F7D\u66F4\u591A",
    "action.load": "\u52A0\u8F7D\u6E05\u5355 (Load)",
    "action.get": "\u6982\u89C8 (Get)",
    "action.describe": "\u8BE6\u60C5 (Describe)",
    "action.describeRefresh": "\u5237\u65B0 Describe",
    "action.loadConfigKey": "\u67E5\u770B\u952E\u503C",
    "action.logs": "\u65E5\u5FD7 (Logs)",
    "action.showEvents": "\u67E5\u770B\u4E8B\u4EF6",
    "action.followEvents": "\u8DDF\u8E2A\u4E8B\u4EF6",
    "action.explain": "\u5B57\u6BB5\u8BF4\u660E (Explain)",
    "action.clusterInfo": "\u96C6\u7FA4\u4FE1\u606F",
    "action.addWatch": "\u6DFB\u52A0\u76D1\u89C6 (Watch)",
    "action.deleteWatch": "\u5220\u9664\u76D1\u89C6",
    "toast.copied": '\u5DF2\u590D\u5236 "{0}"',
    "toast.copyFailed": "\u590D\u5236\u5931\u8D25",
    "toast.loadFailed": "\u52A0\u8F7D {0} \u5931\u8D25\uFF1A{1}",
    "toast.branchTruncated": "\u7ED3\u679C\u5DF2\u622A\u65AD\u4EE5\u6EE1\u8DB3 Orca IPC \u54CD\u5E94\u5927\u5C0F\u9650\u5236\u3002",
    "tree.ariaLabel": "Kubernetes Clusters \u6D4F\u89C8\u5668",
    "tree.empty": "\u672A\u53D1\u73B0 Kubernetes \u4E0A\u4E0B\u6587\u3002",
    "tree.loading": "\u52A0\u8F7D\u4E2D...",
    "tree.noItems": "\u6682\u65E0\u9879\u76EE",
    "tree.failed": "\u52A0\u8F7D\u5931\u8D25",
    "tree.stale": "\u5DF2\u8FC7\u671F",
    "tree.activeBadge": "\u5F53\u524D",
    "tree.loadMore": "\u52A0\u8F7D\u66F4\u591A...",
    "tree.invalidSelector": "\u65E0\u5339\u914D Pod\uFF08\u9009\u62E9\u5668\u65E0\u6548\u6216\u4E3A\u7A7A\uFF09",
    "info.tabSummary": "\u4FE1\u606F",
    "info.loading": "\u6B63\u5728\u52A0\u8F7D\u8D44\u6E90\u8BE6\u60C5...",
    "info.loadFailed": "\u52A0\u8F7D\u8D44\u6E90\u4FE1\u606F\u5931\u8D25",
    "info.fieldContext": "\u4E0A\u4E0B\u6587",
    "info.fieldCluster": "\u96C6\u7FA4",
    "info.fieldServer": "API \u670D\u52A1\u5668",
    "info.fieldNamespace": "\u547D\u540D\u7A7A\u95F4",
    "info.fieldKind": "\u7C7B\u578B",
    "info.fieldName": "\u540D\u79F0",
    "info.fieldApiVersion": "API \u7248\u672C",
    "info.fieldUid": "UID",
    "info.fieldResourceVersion": "\u8D44\u6E90\u7248\u672C",
    "info.fieldStatus": "\u72B6\u6001",
    "info.fieldCreated": "\u521B\u5EFA\u65F6\u95F4",
    "info.fieldScope": "\u4F5C\u7528\u57DF",
    "info.fieldNode": "\u8282\u70B9",
    "info.fieldPodIp": "Pod IP",
    "info.fieldReady": "\u5C31\u7EEA",
    "info.fieldReplicas": "\u526F\u672C",
    "info.fieldServiceType": "\u670D\u52A1\u7C7B\u578B",
    "info.fieldClusterIp": "Cluster IP",
    "info.fieldPorts": "\u7AEF\u53E3",
    "info.fieldChart": "Chart",
    "info.fieldAppVersion": "\u5E94\u7528\u7248\u672C",
    "info.fieldRevision": "\u4FEE\u8BA2\u7248\u672C",
    "info.fieldUpdated": "\u66F4\u65B0\u65F6\u95F4",
    "info.fieldKey": "\u952E\u540D",
    "info.fieldSource": "Kubeconfig \u6765\u6E90",
    "info.warningsTitle": "\u8B66\u544A",
    "info.secretValuesHidden": "\u6811\u5217\u8868\u7EDD\u4E0D\u5C55\u793A Secret \u7684\u503C\u3002",
    "warning.bannerTitle": "Kubeconfig \u8B66\u544A ({0})",
    "statusBar.noContext": "Kubernetes",
    "statusBar.tooltipContext": "\u4E0A\u4E0B\u6587\uFF1A{0}",
    "statusBar.tooltipNamespace": "\u547D\u540D\u7A7A\u95F4\uFF1A{0}",
    "statusBar.tooltipMode": "\u6A21\u5F0F\uFF1A{0}",
    "statusBar.modeReadOnly": "\u53EA\u8BFB",
    "statusBar.modeReadWrite": "\u8BFB\u5199",
    "inspector.tabYaml": "YAML",
    "inspector.tabGet": "Get",
    "inspector.tabDescribe": "Describe",
    "inspector.tabKey": "\u952E\u503C",
    "inspector.tabLogs": "\u65E5\u5FD7",
    "inspector.tabEvents": "\u4E8B\u4EF6",
    "inspector.tabExplain": "Explain",
    "inspector.tabClusterInfo": "\u96C6\u7FA4\u4FE1\u606F",
    "inspector.tabWatches": "\u76D1\u89C6",
    "inspector.refresh": "\u5237\u65B0",
    "inspector.copy": "\u590D\u5236",
    "inspector.export": "\u53E6\u5B58\u4E3A...",
    "inspector.wrap": "\u81EA\u52A8\u6362\u884C",
    "inspector.formatYaml": "YAML",
    "inspector.formatJson": "JSON",
    "inspector.secretMaskedNotice": "\u6E05\u5355\u89C6\u56FE\u4E2D Secret \u503C\u5DF2\u8131\u654F\u3002\u8BF7\u5728 Secret \u4E0B\u9009\u62E9\u5177\u4F53\u952E\u540D\u6309\u9700\u67E5\u770B\u89E3\u7801\u5185\u5BB9\u3002",
    "inspector.resourceChanged": "\u76EE\u6807\u8D44\u6E90\u5DF2\u88AB\u66FF\u6362\uFF08UID \u5DF2\u53D8\u5316\uFF09\u3002\u8BF7\u624B\u52A8\u91CD\u65B0\u52A0\u8F7D\u4EE5\u67E5\u770B\u65B0\u5BF9\u8C61\u3002",
    "inspector.unsavedDraftTitle": "\u653E\u5F03\u672A\u4FDD\u5B58\u7684\u8349\u7A3F\uFF1F",
    "inspector.unsavedDraftMessage": "\u5F53\u524D\u6587\u6863\u5B58\u5728\u672A\u4FDD\u5B58\u7684\u7F16\u8F91\u5185\u5BB9\u3002\u4ECE\u96C6\u7FA4\u5237\u65B0\u5C06\u8986\u76D6\u8349\u7A3F\u3002",
    "inspector.discardAndRefresh": "\u653E\u5F03\u5E76\u5237\u65B0",
    "inspector.exported": '\u5DF2\u5BFC\u51FA "{0}"\u3002',
    "inspector.exportUnavailable": "\u5F53\u524D\u5BBF\u4E3B\u73AF\u5883\u4E0D\u652F\u6301\u6587\u4EF6\u5BFC\u51FA\u3002",
    "describe.useKubectl": "\u4F7F\u7528 kubectl",
    "describe.sourceApi": "API",
    "describe.sourceKubectl": "kubectl",
    "describe.relatedEvents": "\u76F8\u5173\u4E8B\u4EF6",
    "describe.noEvents": "\u672A\u627E\u5230\u76F8\u5173\u4E8B\u4EF6\u3002",
    "key.stateValue": "\u6B63\u5E38\u503C",
    "key.stateEmpty": "\u7A7A\u503C",
    "key.stateAbsent": "\u952E\u4E0D\u5B58\u5728",
    "key.stateBinary": "\u4E8C\u8FDB\u5236\u6570\u636E",
    "key.stateDecodeError": "Base64 \u89E3\u7801\u9519\u8BEF",
    "key.reveal": "\u663E\u793A\u660E\u6587",
    "key.mask": "\u9690\u85CF",
    "key.copyValue": "\u590D\u5236\u503C",
    "key.maskedHint": "\u9ED8\u8BA4\u906E\u7F69\u663E\u793A\u3002\u70B9\u51FB\u201C\u663E\u793A\u660E\u6587\u201D\u67E5\u770B\u5185\u5BB9\u6216\u76F4\u63A5\u590D\u5236\u3002",
    "key.bytes": "{0} \u5B57\u8282",
    "logs.pod": "Pod",
    "logs.container": "\u5BB9\u5668",
    "logs.tailLines": "\u672B\u5C3E\u884C\u6570",
    "logs.sinceSeconds": "\u6700\u8FD1(\u79D2)",
    "logs.timestamps": "\u65F6\u95F4\u6233",
    "logs.previous": "\u4E0A\u6B21\u5BB9\u5668",
    "logs.follow": "\u5B9E\u65F6\u8DDF\u8E2A",
    "logs.stop": "\u505C\u6B62",
    "logs.clear": "\u6E05\u7A7A",
    "logs.filterPlaceholder": "\u8FC7\u6EE4\u65E5\u5FD7\u884C...",
    "logs.noTargets": "\u672A\u627E\u5230\u53EF\u67E5\u770B\u65E5\u5FD7\u7684 Pod \u6216\u5BB9\u5668\u3002",
    "logs.statusStreaming": "\u6D41\u5F0F\u63A5\u6536\u4E2D",
    "logs.statusEof": "\u5DF2\u7ED3\u675F",
    "logs.statusTruncated": "\u5DF2\u622A\u65AD",
    "logs.statusStopped": "\u5DF2\u505C\u6B62",
    "logs.catApp": "\u5E94\u7528",
    "logs.catInit": "\u521D\u59CB\u5316",
    "logs.catEphemeral": "\u4E34\u65F6",
    "events.follow": "\u5B9E\u65F6\u8DDF\u8E2A\u4E8B\u4EF6",
    "events.stopFollow": "\u505C\u6B62\u8DDF\u8E2A",
    "events.empty": "\u5F53\u524D\u4F5C\u7528\u57DF\u6682\u65E0\u4E8B\u4EF6\u3002",
    "events.expired": "\u4E8B\u4EF6\u6D41\u5DF2\u8FC7\u671F\uFF08410 Gone\uFF09\uFF0C\u6B63\u5728\u91CD\u65B0\u540C\u6B65...",
    "events.colType": "\u7C7B\u578B",
    "events.colReason": "\u539F\u56E0",
    "events.colObject": "\u5BF9\u8C61",
    "events.colCount": "\u6B21\u6570",
    "events.colAge": "\u6700\u8FD1\u65F6\u95F4",
    "events.colMessage": "\u6D88\u606F",
    "explain.placeholder": "\u5B57\u6BB5\u8DEF\u5F84\uFF08\u4F8B\u5982 pod.spec.containers\uFF09",
    "explain.run": "\u67E5\u8BE2",
    "explain.noFields": "\u65E0\u5B50\u5B57\u6BB5\u3002",
    "explain.required": "\u5FC5\u586B",
    "clusterInfo.version": "Kubernetes \u7248\u672C",
    "clusterInfo.platform": "\u5E73\u53F0",
    "clusterInfo.goVersion": "Go \u7248\u672C",
    "clusterInfo.server": "API \u670D\u52A1\u5668",
    "clusterInfo.apiGroups": "API \u5206\u7EC4\u6570",
    "clusterInfo.coreVersions": "\u6838\u5FC3 API \u7248\u672C",
    "watch.empty": "\u6682\u65E0\u6D3B\u52A8\u76D1\u89C6\u3002\u8BF7\u5728\u6811\u8282\u70B9\u4E0A\u53F3\u952E\u9009\u62E9\u201C\u6DFB\u52A0\u76D1\u89C6\u201D\u3002",
    "watch.added": '\u5DF2\u5F00\u59CB\u76D1\u89C6 "{0}"\u3002',
    "watch.deleted": "\u5DF2\u79FB\u9664\u76D1\u89C6\u3002",
    "watch.recentChanges": "\u8FD1\u671F\u53D8\u66F4\u8BB0\u5F55",
    "watch.statusActive": "\u6D3B\u52A8\u4E2D",
    "watch.statusReconnecting": "\u91CD\u8FDE\u4E2D",
    "watch.statusResyncing": "\u91CD\u540C\u6B65\u4E2D",
    "watch.statusExpired": "\u5DF2\u8FC7\u671F",
    "watch.statusError": "\u9519\u8BEF",
    "watch.statusStopped": "\u5DF2\u505C\u6B62",
    "toolbar.createResource": "\u521B\u5EFA\u8D44\u6E90",
    "toolbar.multiDoc": "\u591A\u6587\u6863 Apply / Create / Delete",
    "toolbar.kubeconfig": "Kubeconfig \u7BA1\u7406",
    "action.diff": "\u5BF9\u6BD4\u5DEE\u5F02 (Diff)",
    "action.apply": "\u5E94\u7528 (Apply)",
    "action.create": "\u521B\u5EFA (Create)",
    "action.delete": "\u5220\u9664 (Delete)",
    "action.deleteNow": "\u7ACB\u5373\u5220\u9664 (Delete Now)",
    "action.scale": "\u6269\u7F29\u5BB9 (Scale)",
    "action.expose": "\u66B4\u9732\u670D\u52A1 (Expose)",
    "action.runCronJobNow": "\u7ACB\u5373\u8FD0\u884C CronJob",
    "action.addKey": "\u6DFB\u52A0\u952E (Add Key)",
    "action.deleteKey": "\u5220\u9664\u952E (Delete Key)",
    "action.useContext": "\u4F7F\u7528\u4E0A\u4E0B\u6587 (Use Context)",
    "action.deleteContext": "\u5220\u9664\u4E0A\u4E0B\u6587",
    "action.useNamespace": "\u4F7F\u7528\u547D\u540D\u7A7A\u95F4",
    "action.deleteNamespace": "\u5220\u9664\u547D\u540D\u7A7A\u95F4",
    "editor.modeLive": "\u5B9E\u65F6\u6E05\u5355",
    "editor.modeDraft": "\u7F16\u8F91\u8349\u7A3F",
    "editor.modeDiff": "\u5DEE\u5F02\u5BF9\u6BD4",
    "editor.saveDraft": "\u4FDD\u5B58\u8349\u7A3F",
    "editor.discardDraft": "\u653E\u5F03\u8349\u7A3F",
    "editor.apply": "\u5E94\u7528\u5230\u96C6\u7FA4",
    "editor.patchMode": "\u8865\u4E01\u6A21\u5F0F",
    "editor.patchMerge": "Merge",
    "editor.patchStrategic": "Strategic",
    "editor.patchServerSide": "Server-Side",
    "editor.dirtyBadge": "\u672A\u4FDD\u5B58\u8349\u7A3F",
    "editor.savedDraftBadge": "\u8349\u7A3F\u5DF2\u4FDD\u5B58\uFF08\u672A\u5E94\u7528\uFF09",
    "editor.draftSavedToast": "\u8349\u7A3F\u5DF2\u672C\u5730\u4FDD\u5B58\u3002\u70B9\u51FB\u201C\u5E94\u7528\u5230\u96C6\u7FA4\u201D\u4EE5\u63D0\u4EA4\u53D8\u66F4\u3002",
    "editor.noChanges": "\u8349\u7A3F\u4E0E\u5B9E\u65F6\u6587\u6863\u4E00\u81F4\uFF08\u65E0\u53D8\u66F4\uFF09\u3002",
    "editor.readOnlyNotice": "\u5F53\u524D\u5904\u4E8E\u53EA\u8BFB\u6A21\u5F0F\uFF0C\u5199\u64CD\u4F5C\u5DF2\u7981\u7528\u3002",
    "editor.secretMaskedEditNotice": "Secret \u503C\u5DF2\u8131\u654F\u4E3A [REDACTED]\uFF0CApply \u65F6\u5C06\u539F\u6837\u4FDD\u7559\uFF1B\u5982\u9700\u4FEE\u6539 Secret \u952E\u503C\u8BF7\u4F7F\u7528\u201C\u6DFB\u52A0\u952E\u201D\u6216\u201C\u5220\u9664\u952E\u201D\u3002",
    "editor.applyConfirmTitle": "\u786E\u8BA4\u5E94\u7528\u53D8\u66F4\u5230\u96C6\u7FA4\uFF1F",
    "editor.applyConfirmMsg": '\u786E\u5B9A\u5C06\u8349\u7A3F\u5E94\u7528\u5230 "{0}"\uFF08{1} \u8865\u4E01\uFF09\uFF1F',
    "editor.applySuccess": '\u5DF2\u6210\u529F\u5E94\u7528 "{0}"\u3002',
    "editor.createTitle": "\u521B\u5EFA Kubernetes \u8D44\u6E90",
    "editor.createDesc": '\u7F16\u5199\u6216\u7C98\u8D34\u8981\u5728\u4E0A\u4E0B\u6587 "{0}" \u4E2D\u521B\u5EFA\u7684 Kubernetes YAML/JSON \u6E05\u5355\u3002',
    "editor.createSubmit": "\u521B\u5EFA",
    "multidoc.title": "\u591A\u6587\u6863 YAML \u64CD\u4F5C",
    "multidoc.opApply": "Apply \u6587\u4EF6",
    "multidoc.opCreate": "Create \u6587\u4EF6",
    "multidoc.opDelete": "Delete \u6587\u4EF6 / URI",
    "multidoc.sourceYaml": "\u7C98\u8D34 / \u7F16\u8F91 YAML",
    "multidoc.sourcePath": "\u672C\u5730\u6587\u4EF6\u8DEF\u5F84",
    "multidoc.pathPlaceholder": "/path/to/manifests.yaml",
    "multidoc.yamlPlaceholder": "\u7C98\u8D34\u4E00\u4E2A\u6216\u591A\u4E2A\u4EE5 --- \u5206\u9694\u7684 YAML \u6E05\u5355",
    "multidoc.preview": "\u9884\u89C8\u6587\u6863",
    "multidoc.execute": "\u786E\u8BA4\u6267\u884C",
    "multidoc.deleteNow": "\u7ACB\u5373\u5220\u9664\uFF08gracePeriodSeconds=0\uFF0C\u975E\u5F3A\u5236\u5220\u9664\uFF09",
    "multidoc.summary": "\u5171 {0} \u4E2A\u6587\u6863\uFF1A{1} \u4E2A\u6709\u6548\uFF0C{2} \u4E2A\u65E0\u6548",
    "multidoc.resultsSummary": "\u5DF2\u5B8C\u6210\uFF1A\u6210\u529F {0} \u4E2A\uFF0C\u5931\u8D25 {1} \u4E2A",
    "multidoc.colIndex": "#",
    "multidoc.colKind": "\u7C7B\u578B",
    "multidoc.colName": "\u540D\u79F0",
    "multidoc.colNamespace": "\u547D\u540D\u7A7A\u95F4",
    "multidoc.colStatus": "\u72B6\u6001",
    "dialog.cancel": "\u53D6\u6D88",
    "dialog.confirm": "\u786E\u8BA4",
    "dialog.close": "\u5173\u95ED",
    "dialog.deleteTitle": '\u5220\u9664 {0} "{1}"\uFF1F',
    "dialog.deleteNowTitle": '\u7ACB\u5373\u5220\u9664 {0} "{1}"\uFF1F',
    "dialog.deleteMsg": '\u6B64\u64CD\u4F5C\u5C06\u4ECE\u96C6\u7FA4\u6C38\u4E45\u5220\u9664 {0} "{1}"\u3002',
    "dialog.deleteNowMsg": '\u4F7F\u7528 gracePeriodSeconds=0 \u7ACB\u5373\u5220\u9664 {0} "{1}"\u3002\u8FD9\u5E76\u975E\u5F3A\u5236\u5220\u9664\uFF0C\u4E0D\u4F1A\u79FB\u9664 finalizers\u3002',
    "dialog.typeToConfirm": '\u8BF7\u8F93\u5165 "{0}" \u4EE5\u786E\u8BA4\uFF1A',
    "dialog.scaleTitle": '\u6269\u7F29\u5BB9 {0} "{1}"',
    "dialog.scaleReplicas": "\u76EE\u6807\u526F\u672C\u6570 (0-10000)",
    "dialog.scaleSubmit": "\u6267\u884C\u6269\u7F29\u5BB9",
    "dialog.exposeTitle": '\u66B4\u9732 {0} "{1}"',
    "dialog.exposeServiceName": "Service \u540D\u79F0",
    "dialog.exposePort": "\u670D\u52A1\u7AEF\u53E3 (1-65535)",
    "dialog.exposeTargetPort": "\u76EE\u6807\u7AEF\u53E3\uFF08\u53EF\u9009\uFF09",
    "dialog.exposeProtocol": "\u534F\u8BAE",
    "dialog.exposeServiceType": "\u670D\u52A1\u7C7B\u578B",
    "dialog.exposeSubmit": "\u521B\u5EFA Service",
    "dialog.runCronTitle": '\u7ACB\u5373\u8FD0\u884C CronJob "{0}"\uFF1F',
    "dialog.runCronMsg": '\u5C06\u6839\u636E CronJob "{0}" \u7684 spec.jobTemplate \u521B\u5EFA\u4E00\u6B21\u6027\u624B\u52A8 Job\u3002',
    "dialog.runCronJobName": "Job \u540D\u79F0\uFF08\u53EF\u9009\uFF09",
    "dialog.runCronSubmit": "\u7ACB\u5373\u8FD0\u884C",
    "dialog.addKeyTitle": '\u5411 {0} "{1}" \u6DFB\u52A0\u952E',
    "dialog.addKeyName": "\u952E\u540D",
    "dialog.addKeyValue": "\u952E\u503C",
    "dialog.addKeySecretHint": "Secret \u503C\u5C06\u906E\u7F69\u8F93\u5165\u5E76\u7531 worker Base64 \u7F16\u7801\uFF0C\u7EDD\u4E0D\u5199\u5165\u65E5\u5FD7\u3002",
    "dialog.addKeyOverwriteTitle": "\u8986\u76D6\u5DF2\u5B58\u5728\u7684\u952E\uFF1F",
    "dialog.addKeyOverwriteMsg": '{1} "{2}" \u4E2D\u5DF2\u5B58\u5728\u952E "{0}"\u3002\u786E\u5B9A\u8986\u76D6\u5176\u503C\uFF08\u4FDD\u7559\u5176\u4ED6\u6240\u6709\u540C\u7EA7\u952E\uFF09\uFF1F',
    "dialog.addKeySubmit": "\u4FDD\u5B58\u952E",
    "dialog.deleteKeyTitle": '\u4ECE {1} "{2}" \u5220\u9664\u952E "{0}"\uFF1F',
    "dialog.deleteKeyMsg": '\u4EC5\u5220\u9664\u952E "{0}"\uFF0C\u4FDD\u7559\u6240\u6709\u5176\u4ED6\u540C\u7EA7\u952E\u3002',
    "dialog.deleteNsTitle": '\u5220\u9664\u547D\u540D\u7A7A\u95F4 "{0}"\uFF1F',
    "dialog.deleteNsMsg": '\u5220\u9664\u547D\u540D\u7A7A\u95F4 "{0}" \u5C06\u7EC8\u6B62\u5176\u4E2D\u7684\u6240\u6709\u8D44\u6E90\u3002',
    "dialog.deleteNsSteps": "\u547D\u540D\u7A7A\u95F4\u5220\u9664\u6B65\u9AA4",
    "dialog.deleteCtxTitle": '\u5220\u9664\u4E0A\u4E0B\u6587 "{0}"\uFF1F',
    "dialog.deleteCtxLoading": "\u6B63\u5728\u68C0\u67E5\u5171\u4EAB\u7684\u96C6\u7FA4\u548C\u7528\u6237\u5F15\u7528...",
    "dialog.deleteCtxRemoveCluster": '\u540C\u65F6\u79FB\u9664\u672A\u5171\u4EAB\u7684\u96C6\u7FA4 "{0}"',
    "dialog.deleteCtxRemoveUser": '\u540C\u65F6\u79FB\u9664\u672A\u5171\u4EAB\u7684\u7528\u6237 "{0}"',
    "dialog.deleteCtxSharedCluster": '\u96C6\u7FA4 "{0}" \u4ECD\u88AB\u4EE5\u4E0B\u4E0A\u4E0B\u6587\u5171\u4EAB\uFF1A{1}\uFF08\u5C06\u4FDD\u7559\uFF09',
    "dialog.deleteCtxSharedUser": '\u7528\u6237 "{0}" \u4ECD\u88AB\u4EE5\u4E0B\u4E0A\u4E0B\u6587\u5171\u4EAB\uFF1A{1}\uFF08\u5C06\u4FDD\u7559\uFF09',
    "kubeconfig.title": "Kubeconfig \u7BA1\u7406",
    "kubeconfig.tabPaths": "\u8BBE\u7F6E Kubeconfig",
    "kubeconfig.tabMerge": "\u5408\u5E76 Kubeconfig",
    "kubeconfig.tabSave": "\u4FDD\u5B58 Kubeconfig",
    "kubeconfig.pathsDesc": "\u5728 settings.kubeconfigPath \u4E2D\u4FDD\u5B58\u6709\u5E8F\u6587\u4EF6\u8DEF\u5F84\u5217\u8868\uFF08\u4EC5\u4FDD\u5B58\u8DEF\u5F84\uFF0C\u7EDD\u4E0D\u4FDD\u5B58\u6587\u4EF6\u5185\u5BB9\uFF09\u3002",
    "kubeconfig.addPathPlaceholder": "/path/to/kubeconfig",
    "kubeconfig.addPath": "\u6DFB\u52A0\u8DEF\u5F84",
    "kubeconfig.savePaths": "\u5E94\u7528\u8DEF\u5F84",
    "kubeconfig.mergeDesc": "\u7C98\u8D34\u8981\u5408\u5E76\u5230\u76EE\u6807\u6587\u4EF6\u7684 kubeconfig YAML \u5185\u5BB9\u3002",
    "kubeconfig.targetPath": "\u76EE\u6807\u6587\u4EF6\u8DEF\u5F84",
    "kubeconfig.overwriteConflicts": "\u8986\u76D6\u540C\u540D\u7684 context / cluster / user",
    "kubeconfig.mergeSubmit": "\u5408\u5E76 Kubeconfig",
    "kubeconfig.saveDesc": "\u4EE5\u539F\u5B50\u65B9\u5F0F\uFF080600 \u6743\u9650\uFF09\u5C06 kubeconfig YAML \u4FDD\u5B58\u5230\u672C\u5730\u8DEF\u5F84\u3002",
    "kubeconfig.allowOverwrite": "\u5141\u8BB8\u8986\u76D6\u5DF2\u5B58\u5728\u7684\u6587\u4EF6",
    "kubeconfig.saveSubmit": "\u4FDD\u5B58 Kubeconfig",
    "kubeconfig.namespaceSwitched": '\u5F53\u524D\u547D\u540D\u7A7A\u95F4\u5DF2\u5207\u6362\u4E3A "{0}"\u3002',
    "kubeconfig.namespaceUnchanged": '\u547D\u540D\u7A7A\u95F4 "{0}" \u5DF2\u662F\u5F53\u524D\u9009\u4E2D\u9879\u3002'
  };

  // src/shared/i18n.ts
  var CATALOGS = {
    en: EN_MESSAGES,
    "zh-CN": ZH_CN_MESSAGES
  };
  var RTL_LANGS = /* @__PURE__ */ new Set(["ar", "he", "fa", "ur"]);
  function isRtlLocale(locale) {
    const base = locale.trim().toLowerCase().split(/[-_]/)[0] ?? "";
    return RTL_LANGS.has(base);
  }
  function resolveLocale(tag) {
    if (!tag || typeof tag !== "string") {
      return "en";
    }
    const normalized = tag.trim().toLowerCase().replace(/_/g, "-");
    if (normalized === "zh" || normalized === "zh-cn" || normalized === "zh-hans" || normalized.startsWith("zh-hans-") || normalized === "zh-sg") {
      return "zh-CN";
    }
    return "en";
  }
  function interpolateMessage(template, args) {
    if (args.length === 0) {
      return template;
    }
    return template.replace(/\{(\d+)\}/g, (match, indexStr) => {
      const idx = Number(indexStr);
      if (!Number.isInteger(idx) || idx < 0 || idx >= args.length) {
        return match;
      }
      return String(args[idx]);
    });
  }
  function t(locale, key, ...args) {
    const resolved = resolveLocale(locale);
    const catalog = CATALOGS[resolved] ?? EN_MESSAGES;
    const template = catalog[key] ?? EN_MESSAGES[key] ?? key;
    return interpolateMessage(template, args);
  }

  // src/panel/bridge.ts
  var encoder = new TextEncoder();
  function measureJsonBytes(payload) {
    try {
      const serialized = JSON.stringify(payload ?? {});
      if (serialized === void 0) {
        return { ok: false, error: "Payload cannot be serialized to JSON." };
      }
      return { ok: true, bytes: encoder.encode(serialized).byteLength };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }
  var PanelBridge = class {
    orca;
    generation = 0;
    scopeGenerations = /* @__PURE__ */ new Map();
    identityEpoch;
    epochListeners = /* @__PURE__ */ new Set();
    constructor(orca) {
      this.orca = orca ?? (typeof window !== "undefined" ? window.orca : void 0);
    }
    isConnectedToHost() {
      return this.orca !== void 0;
    }
    getLocale() {
      return this.orca?.locale ?? "en";
    }
    getGeneration() {
      return this.generation;
    }
    getIdentityEpoch() {
      return this.identityEpoch;
    }
    bumpGeneration(scope) {
      this.generation += 1;
      if (scope) {
        this.scopeGenerations.set(scope, this.generation);
      } else {
        this.scopeGenerations.clear();
      }
      return this.generation;
    }
    resetBoundary(nextEpoch) {
      const prev = this.identityEpoch;
      this.identityEpoch = nextEpoch;
      this.bumpGeneration();
      if (prev !== nextEpoch) {
        for (const listener of this.epochListeners) {
          listener(nextEpoch, prev);
        }
      }
    }
    onEpochChange(listener) {
      this.epochListeners.add(listener);
      return {
        dispose: () => {
          this.epochListeners.delete(listener);
        }
      };
    }
    canOpenExternal() {
      return typeof this.orca?.shell?.openExternal === "function";
    }
    async openExternal(url) {
      if (!this.orca?.shell?.openExternal) {
        return false;
      }
      await this.orca.shell.openExternal(url);
      return true;
    }
    canSaveAs() {
      return typeof this.orca?.files?.saveAs === "function";
    }
    async saveAs(options) {
      if (!this.orca?.files?.saveAs) {
        return false;
      }
      const result = await this.orca.files.saveAs(options);
      return result !== false;
    }
    onEvent(event, handler) {
      if (!this.orca) {
        return { dispose: () => {
        } };
      }
      return this.orca.plugin.on(event, handler);
    }
    async requestRaw(name, input, options) {
      const scope = options?.scope ?? String(name);
      const reqGen = this.bumpGeneration(scope);
      const startEpoch = this.identityEpoch;
      const measured = measureJsonBytes(input);
      if (!measured.ok) {
        return {
          stale: false,
          generation: reqGen,
          response: errorResponse("INVALID_PARAMS", `Invalid IPC request payload: ${measured.error}`)
        };
      }
      if (measured.bytes > MAX_REQUEST_BYTES) {
        return {
          stale: false,
          generation: reqGen,
          response: errorResponse(
            "TOO_LARGE",
            `IPC request "${String(name)}" is ${measured.bytes} bytes, exceeding the ${MAX_REQUEST_BYTES}-byte safe ceiling.`,
            { bytes: measured.bytes, limit: MAX_REQUEST_BYTES }
          )
        };
      }
      if (!this.orca) {
        return {
          stale: false,
          generation: reqGen,
          response: errorResponse("UNAVAILABLE", "Orca frame runtime (window.orca) is not available.")
        };
      }
      try {
        const response = await this.orca.plugin.request(name, input, {
          signal: options?.signal,
          timeoutMs: options?.timeoutMs
        });
        const latestScopeGen = this.scopeGenerations.get(scope);
        const generationSuperseded = latestScopeGen !== reqGen;
        const epochSuperseded = Boolean(options?.bindEpoch) && startEpoch !== void 0 && this.identityEpoch !== startEpoch;
        if (generationSuperseded || epochSuperseded) {
          return {
            stale: true,
            generation: reqGen,
            response: errorResponse("EXPIRED", "Stale response discarded after newer request or epoch reset.")
          };
        }
        if (response && typeof response === "object" && "identityEpoch" in response && response.identityEpoch) {
          const canAdoptEpoch = name === "k8s:bootstrap" || name === "k8s:settings.set" && response.ok;
          if (this.identityEpoch === void 0) {
            this.identityEpoch = response.identityEpoch;
          } else if (this.identityEpoch !== response.identityEpoch && canAdoptEpoch) {
            const prev = this.identityEpoch;
            this.identityEpoch = response.identityEpoch;
            this.bumpGeneration();
            for (const listener of this.epochListeners) {
              listener(response.identityEpoch, prev);
            }
          }
        }
        return { stale: false, generation: reqGen, response };
      } catch (error) {
        const latestScopeGen = this.scopeGenerations.get(scope);
        const stale = latestScopeGen !== reqGen;
        return {
          stale,
          generation: reqGen,
          response: errorResponse(
            "INTERNAL_ERROR",
            error instanceof Error ? error.message : String(error)
          )
        };
      }
    }
    async bootstrap(input = {}, options) {
      return await this.requestRaw("k8s:bootstrap", input, {
        scope: "bootstrap",
        ...options
      });
    }
    async op(input, options) {
      const payload = {
        ...input,
        identityEpoch: input.identityEpoch ?? this.identityEpoch
      };
      return await this.requestRaw("k8s:op", payload, {
        scope: options?.scope ?? `op:${input.op}`,
        bindEpoch: options?.bindEpoch ?? true,
        signal: options?.signal,
        timeoutMs: options?.timeoutMs
      });
    }
    async updateSettings(patch, options) {
      return await this.requestRaw("k8s:settings.set", patch, {
        scope: "settings.set",
        ...options
      });
    }
    async diagnostics(options) {
      return await this.requestRaw("k8s:diagnostics", {}, {
        scope: "diagnostics",
        ...options
      });
    }
  };

  // src/panel/ui/dom.ts
  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    if (props) {
      if (props.id !== void 0) el.id = props.id;
      if (props.className !== void 0) el.className = props.className;
      if (props.title !== void 0) el.title = props.title;
      if (props.role !== void 0) el.setAttribute("role", props.role);
      if (props.tabIndex !== void 0) el.tabIndex = props.tabIndex;
      if (props.hidden !== void 0) el.hidden = props.hidden;
      if (props.dir !== void 0) el.dir = props.dir;
      if (props.type !== void 0 && "type" in el) {
        el.type = props.type;
      }
      if (props.name !== void 0 && "name" in el) {
        el.name = props.name;
      }
      if (props.value !== void 0 && "value" in el) {
        el.value = props.value;
      }
      if (props.placeholder !== void 0 && "placeholder" in el) {
        el.placeholder = props.placeholder;
      }
      if (props.disabled !== void 0 && "disabled" in el) {
        el.disabled = props.disabled;
      }
      if (props.checked !== void 0 && "checked" in el) {
        el.checked = props.checked;
      }
      if (props.selected !== void 0 && "selected" in el) {
        el.selected = props.selected;
      }
      if (props.readOnly !== void 0 && "readOnly" in el) {
        el.readOnly = props.readOnly;
      }
      if (props.rows !== void 0 && el instanceof HTMLTextAreaElement) {
        el.rows = props.rows;
      }
      if (props.cols !== void 0 && el instanceof HTMLTextAreaElement) {
        el.cols = props.cols;
      }
      if (props.dataset) {
        for (const [key, val] of Object.entries(props.dataset)) {
          if (val !== void 0) {
            el.dataset[key] = val;
          }
        }
      }
      if (props.attrs) {
        for (const [key, val] of Object.entries(props.attrs)) {
          if (val === void 0 || val === false) continue;
          el.setAttribute(key, val === true ? "" : String(val));
        }
      }
      if (props.style) {
        for (const [key, val] of Object.entries(props.style)) {
          if (val !== void 0) {
            el.style.setProperty(key, val);
          }
        }
      }
      const target = el;
      if (props.onClick) target.addEventListener("click", props.onClick);
      if (props.onDblClick) target.addEventListener("dblclick", props.onDblClick);
      if (props.onContextMenu) target.addEventListener("contextmenu", props.onContextMenu);
      if (props.onKeyDown) target.addEventListener("keydown", props.onKeyDown);
      if (props.onInput) target.addEventListener("input", props.onInput);
      if (props.onChange) target.addEventListener("change", props.onChange);
      if (props.onFocus) target.addEventListener("focus", props.onFocus);
      if (props.onBlur) target.addEventListener("blur", props.onBlur);
      if (props.onPointerDown) target.addEventListener("pointerdown", props.onPointerDown);
      if (props.onMouseEnter) target.addEventListener("mouseenter", props.onMouseEnter);
      if (props.onMouseLeave) target.addEventListener("mouseleave", props.onMouseLeave);
    }
    for (const child of children) {
      if (child === null || child === void 0 || typeof child === "boolean") continue;
      if (typeof child === "string" || typeof child === "number") {
        el.appendChild(document.createTextNode(String(child)));
      } else {
        el.appendChild(child);
      }
    }
    return el;
  }
  function clear(el) {
    el.replaceChildren();
  }
  function copyTextSync(value) {
    if (typeof document === "undefined" || !document.body) {
      return false;
    }
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.readOnly = true;
    textarea.setAttribute("aria-hidden", "true");
    textarea.style.position = "fixed";
    textarea.style.insetBlockStart = "-9999px";
    textarea.style.insetInlineStart = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    let copied = false;
    try {
      copied = typeof document.execCommand === "function" ? document.execCommand("copy") : false;
    } catch {
      copied = false;
    } finally {
      textarea.remove();
      if (previousFocus && previousFocus.isConnected) {
        previousFocus.focus();
      }
    }
    return copied;
  }
  var LiveAnnouncer = class {
    element;
    constructor(politeness = "polite") {
      this.element = h("div", {
        className: "k8s-sr-only",
        attrs: {
          "aria-live": politeness,
          "aria-atomic": "true",
          role: politeness === "assertive" ? "alert" : "status"
        }
      });
    }
    announce(message) {
      this.element.textContent = "";
      this.element.textContent = message;
    }
    dispose() {
      this.element.remove();
    }
  };

  // src/panel/ui/icons.ts
  var SVG_NS = "http://www.w3.org/2000/svg";
  var ICON_SHAPES = {
    kubernetes: {
      viewBox: "0 0 24 24",
      mode: "fill",
      paths: [
        "M12 4.2A7.8 7.8 0 1 1 11.99 4.2ZM12 6.5A5.5 5.5 0 1 0 12.01 6.5ZM12 9.4A2.6 2.6 0 1 1 11.99 9.4ZM12 11.05A0.95 0.95 0 1 0 12.01 11.05ZM12.75 9.7L12.75 6.3L11.25 6.3L11.25 9.7ZM12.85 4.4L13.05 1.1L10.95 1.1L11.15 4.4ZM14.27 11.16L16.93 9.04L15.99 7.86L13.33 9.98ZM18.47 7.92L21.17 6.02L19.87 4.38L17.41 6.60ZM14.07 13.24L17.39 14.00L17.73 12.54L14.41 11.78ZM19.22 14.52L22.40 15.45L22.86 13.41L19.60 12.86ZM12.32 14.40L13.79 17.47L15.15 16.81L13.68 13.74ZM14.53 19.22L15.78 22.28L17.68 21.36L16.07 18.48ZM11.68 14.40L10.21 17.47L8.85 16.81L10.32 13.74ZM9.47 19.22L8.22 22.28L6.32 21.36L7.93 18.48ZM9.93 13.24L6.61 14.00L6.27 12.54L9.59 11.78ZM4.78 14.52L1.60 15.45L1.14 13.41L4.40 12.86ZM9.73 11.16L7.07 9.04L8.01 7.86L10.67 9.98ZM5.53 7.92L2.83 6.02L4.13 4.38L6.59 6.60Z"
      ]
    },
    "chevron-right": {
      paths: ["M6 3.5L10.5 8L6 12.5"]
    },
    "chevron-down": {
      paths: ["M3.5 6L8 10.5L12.5 6"]
    },
    cluster: {
      paths: ["M8 1.75L13.5 4.9V11.1L8 14.25L2.5 11.1V4.9L8 1.75Z", "M8 5.2V10.8", "M5.5 6.8L10.5 9.2", "M10.5 6.8L5.5 9.2"]
    },
    namespace: {
      paths: ["M2.5 4A1.5 1.5 0 0 1 4 2.5H12A1.5 1.5 0 0 1 13.5 4V12A1.5 1.5 0 0 1 12 13.5H4A1.5 1.5 0 0 1 2.5 12Z", "M2.5 6H13.5"]
    },
    node: {
      paths: ["M2.5 3.5H13.5V6.8H2.5Z", "M2.5 9.2H13.5V12.5H2.5Z", "M4.75 5.15H4.76", "M4.75 10.85H4.76"]
    },
    workload: {
      paths: ["M8 2L13.5 5L8 8L2.5 5Z", "M2.5 8L8 11L13.5 8", "M2.5 11L8 14L13.5 11"]
    },
    deployment: {
      paths: ["M3 3H7.2V7.2H3Z", "M8.8 3H13V7.2H8.8Z", "M3 8.8H7.2V13H3Z", "M8.8 8.8H13V13H8.8Z"]
    },
    pod: {
      paths: ["M8 2L13 4.8V11.2L8 14L3 11.2V4.8Z", "M8 8V14", "M8 8L13 4.8", "M8 8L3 4.8"]
    },
    service: {
      paths: ["M8 2.5A2 2 0 1 1 8 6.5A2 2 0 1 1 8 2.5Z", "M3.5 10A1.75 1.75 0 1 1 3.5 13.5A1.75 1.75 0 1 1 3.5 10Z", "M12.5 10A1.75 1.75 0 1 1 12.5 13.5A1.75 1.75 0 1 1 12.5 10Z", "M6.8 6.1L4.5 10.2", "M9.2 6.1L11.5 10.2"]
    },
    network: {
      paths: ["M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z", "M2 8H14", "M8 2C9.8 4 9.8 12 8 14", "M8 2C6.2 4 6.2 12 8 14"]
    },
    storage: {
      paths: ["M3 4.5C3 3.4 5.2 2.5 8 2.5C10.8 2.5 13 3.4 13 4.5V11.5C13 12.6 10.8 13.5 8 13.5C5.2 13.5 3 12.6 3 11.5Z", "M3 4.5C3 5.6 5.2 6.5 8 6.5C10.8 6.5 13 5.6 13 4.5", "M3 8C3 9.1 5.2 10 8 10C10.8 10 13 9.1 13 8"]
    },
    config: {
      paths: ["M3 4H13", "M3 8H13", "M3 12H13", "M5.5 2.75V5.25", "M10.5 6.75V9.25", "M7 10.75V13.25"]
    },
    secret: {
      paths: ["M5.5 6.5A3 3 0 1 1 9.5 9.3L13.5 13.3M11.2 11L12.6 9.6M9.7 9.5L11.1 8.1"]
    },
    crd: {
      paths: ["M5.5 4L2.5 8L5.5 12", "M10.5 4L13.5 8L10.5 12", "M9 3L7 13"]
    },
    helm: {
      paths: ["M8 2.2A5.8 5.8 0 1 0 8 13.8A5.8 5.8 0 1 0 8 2.2Z", "M8 5.5A2.5 2.5 0 1 0 8 10.5A2.5 2.5 0 1 0 8 5.5Z", "M8 1V5.5", "M8 10.5V15", "M1 8H5.5", "M10.5 8H15"]
    },
    "helm-repo": {
      paths: ["M2.5 3.5H13.5V12.5H2.5Z", "M5.5 3.5V12.5", "M8 6.5H11.5", "M8 9.5H11.5"]
    },
    "status-ready": {
      paths: ["M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z", "M5.4 8.2L7.1 9.9L10.8 6.2"]
    },
    "status-progressing": {
      paths: ["M8 2A6 6 0 1 0 14 8", "M8 4.8V8L10.2 9.4"]
    },
    "status-warning": {
      paths: ["M8 2.2L14 13H2Z", "M8 6V9.2", "M8 11.2H8.01"]
    },
    "status-error": {
      paths: ["M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z", "M5.7 5.7L10.3 10.3", "M10.3 5.7L5.7 10.3"]
    },
    "status-unknown": {
      paths: ["M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z", "M6.4 6.3C6.6 5.4 7.3 5 8.1 5C9 5 9.6 5.6 9.6 6.4C9.6 7.4 8 7.7 8 8.8", "M8 11.1H8.01"]
    },
    refresh: {
      paths: ["M13 8A5 5 0 1 1 11.5 4.4", "M13 2.5V5.5H10"]
    },
    collapse: {
      paths: ["M3 4H13", "M5 8L8 5.5L11 8", "M5 12.5L8 10L11 12.5"]
    },
    copy: {
      paths: ["M5.5 5.5H12.5V12.5H5.5Z", "M3.5 10.5V3.5H10.5"]
    },
    more: {
      mode: "fill",
      paths: ["M4 8A1.1 1.1 0 1 1 1.8 8A1.1 1.1 0 1 1 4 8ZM9.1 8A1.1 1.1 0 1 1 6.9 8A1.1 1.1 0 1 1 9.1 8ZM14.2 8A1.1 1.1 0 1 1 12 8A1.1 1.1 0 1 1 14.2 8Z"]
    },
    terminal: {
      paths: ["M2.5 3.5H13.5V12.5H2.5Z", "M5 6.5L7 8L5 9.5", "M8.5 9.5H11"]
    },
    "port-forward": {
      paths: ["M3 5.5H12.5", "M10 3L12.5 5.5L10 8", "M13 10.5H3.5", "M6 8L3.5 10.5L6 13"]
    },
    search: {
      paths: ["M7 2.5A4.5 4.5 0 1 0 7 11.5A4.5 4.5 0 1 0 7 2.5Z", "M10.4 10.4L13.5 13.5"]
    },
    settings: {
      paths: ["M8 5.5A2.5 2.5 0 1 0 8 10.5A2.5 2.5 0 1 0 8 5.5Z", "M8 2V3.6", "M8 12.4V14", "M2 8H3.6", "M12.4 8H14", "M3.8 3.8L4.9 4.9", "M11.1 11.1L12.2 12.2", "M12.2 3.8L11.1 4.9", "M4.9 11.1L3.8 12.2"]
    },
    close: {
      paths: ["M4 4L12 12", "M12 4L4 12"]
    },
    check: {
      paths: ["M3.5 8.5L6.5 11.5L12.5 4.5"]
    },
    info: {
      paths: ["M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z", "M8 7.2V11", "M8 5.1H8.01"]
    },
    lock: {
      paths: ["M4 7.5H12V13H4Z", "M5.5 7.5V5.5A2.5 2.5 0 0 1 10.5 5.5V7.5"]
    },
    unlock: {
      paths: ["M4 7.5H12V13H4Z", "M5.5 7.5V5.5A2.5 2.5 0 0 1 10.2 4.3"]
    },
    spinner: {
      paths: ["M8 2A6 6 0 0 1 14 8"]
    },
    file: {
      paths: ["M4 2.5H9.5L12.5 5.5V13.5H4Z", "M9.5 2.5V5.5H12.5"]
    },
    diff: {
      paths: ["M3 3H13V13H3Z", "M8 3V13", "M5.5 6.5V9.5", "M4 8H7", "M9.5 8H12"]
    },
    "arrow-left": {
      paths: ["M12.5 8H3.5", "M7 4.5L3.5 8L7 11.5"]
    },
    logs: {
      paths: ["M3 3.5H13", "M3 6.5H11", "M3 9.5H13", "M3 12.5H9"]
    },
    events: {
      paths: ["M2 8H4.5L6.5 3.5L9.5 12.5L11.5 8H14"]
    },
    watch: {
      paths: ["M1.8 8C3.2 5 5.4 3.5 8 3.5C10.6 3.5 12.8 5 14.2 8C12.8 11 10.6 12.5 8 12.5C5.4 12.5 3.2 11 1.8 8Z", "M8 6A2 2 0 1 0 8 10A2 2 0 1 0 8 6Z"]
    },
    book: {
      paths: ["M3 3H7.5C8.5 3 9 3.5 9 4.5V13C9 12.2 8.4 11.8 7.5 11.8H3Z", "M13 3H8.5C7.5 3 7 3.5 7 4.5V13C7 12.2 7.6 11.8 8.5 11.8H13Z"]
    },
    download: {
      paths: ["M8 2.5V10", "M5 7.5L8 10.5L11 7.5", "M3 13H13"]
    },
    wrap: {
      paths: ["M2.5 4.5H13.5", "M2.5 8H11A2 2 0 0 1 11 12H8.5", "M10 10.5L8.5 12L10 13.5", "M2.5 11.5H6"]
    },
    play: {
      paths: ["M5 3.5L12.5 8L5 12.5Z"]
    },
    stop: {
      paths: ["M4.5 4.5H11.5V11.5H4.5Z"]
    },
    table: {
      paths: ["M2.5 3.5H13.5V12.5H2.5Z", "M2.5 6.5H13.5", "M6.5 6.5V12.5", "M10 6.5V12.5"]
    },
    trash: {
      paths: ["M3.5 4.5H12.5", "M6 4.5V3H10V4.5", "M5 4.5V13H11V4.5", "M7 7V11", "M9 7V11"]
    },
    plus: {
      paths: ["M8 3V13", "M3 8H13"]
    },
    edit: {
      paths: ["M11.2 2.8L13.2 4.8L5.5 12.5L3 13L3.5 10.5L11.2 2.8Z"]
    },
    upload: {
      paths: ["M8 10.5V3", "M5 5.5L8 2.5L11 5.5", "M3 13H13"]
    },
    scale: {
      paths: ["M3 6.5V3H6.5", "M3 3L7 7", "M13 9.5V13H9.5", "M13 13L9 9"]
    },
    sliders: {
      paths: ["M3 4.5H13", "M3 8H13", "M3 11.5H13", "M6 3V6", "M10.5 6.5V9.5", "M5 10V13"]
    },
    zap: {
      paths: ["M9 2L3.5 9H8L7 14L12.5 7H8L9 2Z"]
    }
  };
  function createIcon(name, className = "", size = 16) {
    const shape = ICON_SHAPES[name];
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", shape.viewBox ?? "0 0 16 16");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", className ? `k8s-icon ${className}` : "k8s-icon");
    const mode = shape.mode ?? "stroke";
    for (const d of shape.paths) {
      const pathEl = document.createElementNS(SVG_NS, "path");
      pathEl.setAttribute("d", d);
      if (mode === "fill") {
        pathEl.setAttribute("fill", "currentColor");
      } else {
        pathEl.setAttribute("fill", "none");
        pathEl.setAttribute("stroke", "currentColor");
        pathEl.setAttribute("stroke-width", "1.4");
        pathEl.setAttribute("stroke-linecap", "round");
        pathEl.setAttribute("stroke-linejoin", "round");
      }
      svg.appendChild(pathEl);
    }
    return svg;
  }

  // src/panel/ui/primitives.ts
  var tabsInstanceCounter = 0;
  function escapeAttrValue(value) {
    if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
      return CSS.escape(value);
    }
    return value.replace(/["\\]/g, "\\$&");
  }
  var Tabs = class {
    element;
    instanceId;
    tabList;
    panelHost;
    tabs = [];
    activeId = null;
    onChange;
    constructor(tabs, initialTabId, onChange) {
      tabsInstanceCounter += 1;
      this.instanceId = tabsInstanceCounter;
      this.onChange = onChange;
      this.tabList = h("div", {
        className: "k8s-tablist",
        role: "tablist"
      });
      this.panelHost = h("div", {
        className: "k8s-tabpanel-host"
      });
      this.element = h("div", { className: "k8s-tabs" }, this.tabList, this.panelHost);
      this.setTabs(tabs, initialTabId);
    }
    setTabs(tabs, activeTabId) {
      this.tabs = tabs;
      const candidate = activeTabId ?? this.activeId;
      this.activeId = candidate && tabs.some((t2) => t2.id === candidate) ? candidate : tabs[0]?.id ?? null;
      this.render();
    }
    getActiveId() {
      return this.activeId;
    }
    select(tabId, focus = false) {
      if (!this.tabs.some((t2) => t2.id === tabId) || this.activeId === tabId) return;
      this.activeId = tabId;
      this.render();
      if (focus) {
        const btn = this.tabList.querySelector(`[data-tab-id="${escapeAttrValue(tabId)}"]`);
        btn?.focus();
      }
      this.onChange?.(tabId);
    }
    render() {
      clear(this.tabList);
      clear(this.panelHost);
      const buttons = [];
      for (const tab of this.tabs) {
        const isSelected = tab.id === this.activeId;
        const tabDomId = `k8s-tab-${this.instanceId}-${tab.id}`;
        const panelDomId = `k8s-tabpanel-${this.instanceId}-${tab.id}`;
        const btn = h(
          "button",
          {
            id: tabDomId,
            type: "button",
            role: "tab",
            className: isSelected ? "k8s-tab is-active" : "k8s-tab",
            tabIndex: isSelected ? 0 : -1,
            dataset: { tabId: tab.id },
            attrs: {
              "aria-selected": String(isSelected),
              "aria-controls": panelDomId
            },
            onClick: () => this.select(tab.id, false),
            onKeyDown: (event) => {
              const idx = buttons.indexOf(btn);
              if (event.key === "ArrowRight") {
                event.preventDefault();
                const next = this.tabs[(idx + 1) % this.tabs.length];
                if (next) this.select(next.id, true);
              } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                const prev = this.tabs[(idx - 1 + this.tabs.length) % this.tabs.length];
                if (prev) this.select(prev.id, true);
              } else if (event.key === "Home") {
                event.preventDefault();
                if (this.tabs[0]) this.select(this.tabs[0].id, true);
              } else if (event.key === "End") {
                event.preventDefault();
                const last = this.tabs[this.tabs.length - 1];
                if (last) this.select(last.id, true);
              }
            }
          },
          tab.icon ? createIcon(tab.icon, "k8s-tab-icon", 14) : null,
          h("span", null, tab.label),
          tab.badge ? h("span", { className: "k8s-badge" }, tab.badge) : null
        );
        buttons.push(btn);
        this.tabList.appendChild(btn);
      }
      const active = this.tabs.find((t2) => t2.id === this.activeId);
      if (active) {
        const panel = h(
          "div",
          {
            id: `k8s-tabpanel-${this.instanceId}-${active.id}`,
            className: "k8s-tabpanel",
            role: "tabpanel",
            attrs: { "aria-labelledby": `k8s-tab-${this.instanceId}-${active.id}` }
          },
          active.render()
        );
        this.panelHost.appendChild(panel);
      }
    }
  };
  var Table = class {
    element;
    options;
    rows = [];
    sortKey = null;
    sortDir = "asc";
    selectedId = null;
    constructor(options) {
      this.options = options;
      this.element = h("div", { className: "k8s-table-wrap" });
      this.render();
    }
    setRows(rows) {
      this.rows = [...rows];
      this.render();
    }
    getSelectedId() {
      return this.selectedId;
    }
    sortBy(key) {
      if (this.sortKey === key) {
        this.sortDir = this.sortDir === "asc" ? "desc" : "asc";
      } else {
        this.sortKey = key;
        this.sortDir = "asc";
      }
      this.render();
    }
    getSortedRows() {
      if (!this.sortKey) return this.rows;
      const col = this.options.columns.find((c) => c.key === this.sortKey);
      if (!col) return this.rows;
      const dir = this.sortDir === "asc" ? 1 : -1;
      return [...this.rows].sort((a, b) => {
        const av = col.getValue(a);
        const bv = col.getValue(b);
        if (typeof av === "number" && typeof bv === "number") {
          return (av - bv) * dir;
        }
        return String(av).localeCompare(String(bv)) * dir;
      });
    }
    render() {
      clear(this.element);
      const sorted = this.getSortedRows();
      const headerCells = this.options.columns.map((col) => {
        const isSorted = this.sortKey === col.key;
        const ariaSort = isSorted ? this.sortDir === "asc" ? "ascending" : "descending" : "none";
        if (col.sortable) {
          return h(
            "th",
            {
              className: col.align === "end" ? "k8s-th k8s-align-end" : "k8s-th",
              attrs: { scope: "col", "aria-sort": ariaSort }
            },
            h(
              "button",
              {
                type: "button",
                className: "k8s-th-sort-btn",
                onClick: () => this.sortBy(col.key)
              },
              col.label,
              isSorted ? h("span", { className: "k8s-sort-indicator" }, this.sortDir === "asc" ? " \u25B2" : " \u25BC") : null
            )
          );
        }
        return h(
          "th",
          {
            className: col.align === "end" ? "k8s-th k8s-align-end" : "k8s-th",
            attrs: { scope: "col" }
          },
          col.label
        );
      });
      const tbody = h("tbody");
      if (sorted.length === 0) {
        tbody.appendChild(
          h(
            "tr",
            null,
            h(
              "td",
              {
                className: "k8s-table-empty",
                attrs: { colspan: this.options.columns.length }
              },
              this.options.emptyLabel ?? "No rows"
            )
          )
        );
      } else {
        for (const row of sorted) {
          const rowId = this.options.getRowId(row);
          const isSelected = rowId === this.selectedId;
          const tr = h(
            "tr",
            {
              className: isSelected ? "k8s-tr is-selected" : "k8s-tr",
              tabIndex: this.options.onRowSelect ? 0 : void 0,
              dataset: { rowId },
              attrs: { "aria-selected": String(isSelected) },
              onClick: () => {
                if (!this.options.onRowSelect) return;
                this.selectedId = rowId;
                this.render();
                this.options.onRowSelect(row);
              },
              onKeyDown: (event) => {
                if (!this.options.onRowSelect) return;
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  this.selectedId = rowId;
                  this.render();
                  const restoredRow = this.element.querySelector(
                    `tr[data-row-id="${escapeAttrValue(rowId)}"]`
                  );
                  restoredRow?.focus();
                  this.options.onRowSelect(row);
                }
              }
            },
            ...this.options.columns.map((col) => {
              const content = col.renderCell ? col.renderCell(row) : String(col.getValue(row));
              return h(
                "td",
                {
                  className: [
                    "k8s-td",
                    col.mono ? "k8s-mono" : "",
                    col.align === "end" ? "k8s-align-end" : ""
                  ].filter(Boolean).join(" ")
                },
                content
              );
            })
          );
          tbody.appendChild(tr);
        }
      }
      const tableEl = h(
        "table",
        {
          className: "k8s-table",
          attrs: { "aria-label": this.options.ariaLabel }
        },
        h("thead", null, h("tr", null, ...headerCells)),
        tbody
      );
      this.element.appendChild(tableEl);
    }
  };
  var ToastManager = class {
    element;
    timers = /* @__PURE__ */ new Map();
    counter = 0;
    constructor() {
      this.element = h("div", {
        className: "k8s-toast-stack",
        attrs: { "aria-live": "polite", "aria-relevant": "additions removals" }
      });
    }
    show(options) {
      this.counter += 1;
      const id = `k8s-toast-${this.counter}`;
      const tone = options.tone ?? "info";
      const iconName = tone === "success" ? "status-ready" : tone === "warning" ? "status-warning" : tone === "error" ? "status-error" : "info";
      const toastEl = h(
        "div",
        {
          id,
          className: `k8s-toast k8s-toast-${tone}`,
          role: tone === "error" ? "alert" : "status"
        },
        createIcon(iconName, "k8s-toast-icon", 14),
        h("span", { className: "k8s-toast-msg" }, options.message),
        h(
          "button",
          {
            type: "button",
            className: "k8s-icon-btn",
            title: "Dismiss",
            attrs: { "aria-label": "Dismiss notification" },
            onClick: () => this.dismiss(id)
          },
          createIcon("close", "", 12)
        )
      );
      this.element.appendChild(toastEl);
      const duration = options.durationMs ?? 4e3;
      if (duration > 0) {
        const timer = setTimeout(() => this.dismiss(id), duration);
        this.timers.set(id, timer);
      }
      return id;
    }
    dismiss(id) {
      const timer = this.timers.get(id);
      if (timer) {
        clearTimeout(timer);
        this.timers.delete(id);
      }
      const el = this.element.querySelector(`#${id}`);
      el?.remove();
    }
    clearAll() {
      for (const timer of this.timers.values()) {
        clearTimeout(timer);
      }
      this.timers.clear();
      clear(this.element);
    }
  };
  var MAX_DIFF_DP_CELLS = 2e6;
  function computeLineDiff(beforeText, afterText, maxDpCells = MAX_DIFF_DP_CELLS) {
    const a = beforeText === "" ? [] : beforeText.split("\n");
    const b = afterText === "" ? [] : afterText.split("\n");
    let prefix = 0;
    const minLen = Math.min(a.length, b.length);
    while (prefix < minLen && a[prefix] === b[prefix]) {
      prefix += 1;
    }
    let suffix = 0;
    while (suffix < a.length - prefix && suffix < b.length - prefix && a[a.length - 1 - suffix] === b[b.length - 1 - suffix]) {
      suffix += 1;
    }
    const lines = [];
    let added = 0;
    let removed = 0;
    let unchanged = 0;
    for (let p = 0; p < prefix; p += 1) {
      lines.push({ kind: "context", oldLine: p + 1, newLine: p + 1, text: a[p] ?? "" });
      unchanged += 1;
    }
    const midA = a.slice(prefix, a.length - suffix);
    const midB = b.slice(prefix, b.length - suffix);
    const m = midA.length;
    const n = midB.length;
    let oldNum = prefix + 1;
    let newNum = prefix + 1;
    if (m * n > maxDpCells) {
      for (let i = 0; i < m; i += 1) {
        lines.push({ kind: "del", oldLine: oldNum, text: midA[i] ?? "" });
        oldNum += 1;
        removed += 1;
      }
      for (let j = 0; j < n; j += 1) {
        lines.push({ kind: "add", newLine: newNum, text: midB[j] ?? "" });
        newNum += 1;
        added += 1;
      }
    } else if (m > 0 || n > 0) {
      const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
      for (let i2 = m - 1; i2 >= 0; i2 -= 1) {
        const row = dp[i2];
        const nextRow = dp[i2 + 1];
        for (let j2 = n - 1; j2 >= 0; j2 -= 1) {
          if (midA[i2] === midB[j2]) {
            row[j2] = (nextRow[j2 + 1] ?? 0) + 1;
          } else {
            row[j2] = Math.max(nextRow[j2] ?? 0, row[j2 + 1] ?? 0);
          }
        }
      }
      let i = 0;
      let j = 0;
      while (i < m && j < n) {
        if (midA[i] === midB[j]) {
          lines.push({ kind: "context", oldLine: oldNum, newLine: newNum, text: midA[i] ?? "" });
          i += 1;
          j += 1;
          oldNum += 1;
          newNum += 1;
          unchanged += 1;
        } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
          lines.push({ kind: "del", oldLine: oldNum, text: midA[i] ?? "" });
          i += 1;
          oldNum += 1;
          removed += 1;
        } else {
          lines.push({ kind: "add", newLine: newNum, text: midB[j] ?? "" });
          j += 1;
          newNum += 1;
          added += 1;
        }
      }
      while (i < m) {
        lines.push({ kind: "del", oldLine: oldNum, text: midA[i] ?? "" });
        i += 1;
        oldNum += 1;
        removed += 1;
      }
      while (j < n) {
        lines.push({ kind: "add", newLine: newNum, text: midB[j] ?? "" });
        j += 1;
        newNum += 1;
        added += 1;
      }
    }
    for (let s = 0; s < suffix; s += 1) {
      const idxA = a.length - suffix + s;
      const idxB = b.length - suffix + s;
      lines.push({ kind: "context", oldLine: idxA + 1, newLine: idxB + 1, text: a[idxA] ?? "" });
      unchanged += 1;
    }
    return { lines, stats: { added, removed, unchanged } };
  }
  var DiffView = class {
    element;
    mode;
    before;
    after;
    beforeLabel;
    afterLabel;
    constructor(options) {
      this.before = options.before;
      this.after = options.after;
      this.beforeLabel = options.beforeLabel ?? "Live";
      this.afterLabel = options.afterLabel ?? "Draft";
      this.mode = options.mode ?? "unified";
      this.element = h("div", { className: "k8s-diff-view", dataset: { mode: this.mode } });
      this.render();
    }
    getMode() {
      return this.mode;
    }
    setMode(mode) {
      this.mode = mode;
      this.element.dataset.mode = mode;
      this.render();
    }
    update(before, after) {
      this.before = before;
      this.after = after;
      this.render();
    }
    render() {
      clear(this.element);
      const { lines, stats } = computeLineDiff(this.before, this.after);
      const header = h(
        "div",
        { className: "k8s-diff-header" },
        h(
          "div",
          { className: "k8s-diff-stats" },
          h("span", { className: "k8s-diff-stat-add" }, `+${stats.added}`),
          h("span", { className: "k8s-diff-stat-del" }, `-${stats.removed}`),
          h("span", { className: "k8s-muted-text" }, `${this.beforeLabel} \u2192 ${this.afterLabel}`)
        ),
        h(
          "div",
          { className: "k8s-diff-mode-toggle", role: "group", attrs: { "aria-label": "Diff layout mode" } },
          h(
            "button",
            {
              type: "button",
              className: this.mode === "unified" ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
              attrs: { "aria-pressed": String(this.mode === "unified") },
              onClick: () => this.setMode("unified")
            },
            "Unified"
          ),
          h(
            "button",
            {
              type: "button",
              className: this.mode === "side-by-side" ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
              attrs: { "aria-pressed": String(this.mode === "side-by-side") },
              onClick: () => this.setMode("side-by-side")
            },
            "Side-by-side"
          )
        )
      );
      const body = h("div", {
        className: `k8s-diff-body k8s-code-pane k8s-diff-${this.mode}`,
        dir: "ltr"
      });
      if (this.mode === "unified") {
        for (const line of lines) {
          const marker = line.kind === "add" ? "+" : line.kind === "del" ? "-" : " ";
          body.appendChild(
            h(
              "div",
              { className: `k8s-diff-row k8s-diff-row-${line.kind}` },
              h("span", { className: "k8s-diff-ln" }, line.oldLine !== void 0 ? String(line.oldLine) : ""),
              h("span", { className: "k8s-diff-ln" }, line.newLine !== void 0 ? String(line.newLine) : ""),
              h("span", { className: "k8s-diff-marker" }, marker),
              h("span", { className: "k8s-diff-code" }, line.text)
            )
          );
        }
      } else {
        const leftPane = h("div", { className: "k8s-diff-side" });
        const rightPane = h("div", { className: "k8s-diff-side" });
        for (const line of lines) {
          if (line.kind === "context") {
            leftPane.appendChild(
              h(
                "div",
                { className: "k8s-diff-row k8s-diff-row-context" },
                h("span", { className: "k8s-diff-ln" }, String(line.oldLine ?? "")),
                h("span", { className: "k8s-diff-code" }, line.text)
              )
            );
            rightPane.appendChild(
              h(
                "div",
                { className: "k8s-diff-row k8s-diff-row-context" },
                h("span", { className: "k8s-diff-ln" }, String(line.newLine ?? "")),
                h("span", { className: "k8s-diff-code" }, line.text)
              )
            );
          } else if (line.kind === "del") {
            leftPane.appendChild(
              h(
                "div",
                { className: "k8s-diff-row k8s-diff-row-del" },
                h("span", { className: "k8s-diff-ln" }, String(line.oldLine ?? "")),
                h("span", { className: "k8s-diff-code" }, line.text)
              )
            );
            rightPane.appendChild(
              h("div", { className: "k8s-diff-row k8s-diff-row-empty" }, h("span", { className: "k8s-diff-ln" }, ""), h("span", { className: "k8s-diff-code" }, ""))
            );
          } else {
            leftPane.appendChild(
              h("div", { className: "k8s-diff-row k8s-diff-row-empty" }, h("span", { className: "k8s-diff-ln" }, ""), h("span", { className: "k8s-diff-code" }, ""))
            );
            rightPane.appendChild(
              h(
                "div",
                { className: "k8s-diff-row k8s-diff-row-add" },
                h("span", { className: "k8s-diff-ln" }, String(line.newLine ?? "")),
                h("span", { className: "k8s-diff-code" }, line.text)
              )
            );
          }
        }
        body.appendChild(leftPane);
        body.appendChild(rightPane);
      }
      this.element.appendChild(header);
      this.element.appendChild(body);
    }
  };
  function createEmptyState(options) {
    return h(
      "div",
      { className: "k8s-state-card" },
      createIcon(options.icon ?? "info", "k8s-state-icon", 22),
      h("div", { className: "k8s-state-title" }, options.title),
      options.description ? h("p", { className: "k8s-state-desc" }, options.description) : null,
      options.actionLabel && options.onAction ? h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-primary",
          onClick: options.onAction
        },
        options.actionLabel
      ) : null
    );
  }
  function createErrorState(options) {
    return h(
      "div",
      { className: "k8s-state-card k8s-state-card-error", role: "alert" },
      createIcon(options.icon ?? "status-error", "k8s-state-icon k8s-tone-error", 22),
      h("div", { className: "k8s-state-title" }, options.title),
      options.description ? h("p", { className: "k8s-state-desc" }, options.description) : null,
      options.actionLabel && options.onAction ? h(
        "button",
        {
          type: "button",
          className: "k8s-btn",
          onClick: options.onAction
        },
        options.actionLabel
      ) : null
    );
  }

  // src/panel/ui/split-view.ts
  var SplitView = class {
    element;
    primaryPane;
    secondaryPane;
    divider;
    ratio;
    minPrimaryPx;
    minSecondaryPx;
    minRatio;
    maxRatio;
    onRatioChange;
    dragging = false;
    handlePointerMoveBound;
    handlePointerUpBound;
    constructor(options = {}) {
      this.minPrimaryPx = options.minPrimaryPx ?? 180;
      this.minSecondaryPx = options.minSecondaryPx ?? 240;
      this.minRatio = options.minRatio ?? 0.18;
      this.maxRatio = options.maxRatio ?? 0.72;
      this.onRatioChange = options.onRatioChange;
      this.ratio = this.clampRatio(options.initialRatio ?? 0.3, 0);
      this.primaryPane = h("section", {
        className: "k8s-split-primary",
        attrs: { "aria-label": "Explorer" }
      });
      this.secondaryPane = h("section", {
        className: "k8s-split-secondary",
        attrs: { "aria-label": "Inspector" }
      });
      this.divider = h("div", {
        className: "k8s-split-divider",
        role: "separator",
        tabIndex: 0,
        attrs: {
          "aria-orientation": "vertical",
          "aria-label": options.ariaLabel ?? "Resize explorer and inspector panes",
          "aria-valuemin": Math.round(this.minRatio * 100),
          "aria-valuemax": Math.round(this.maxRatio * 100),
          "aria-valuenow": Math.round(this.ratio * 100)
        },
        onPointerDown: (event) => this.startDrag(event),
        onKeyDown: (event) => this.handleKeyDown(event)
      });
      this.element = h(
        "div",
        {
          className: "k8s-split-view",
          dataset: { activePane: "primary" }
        },
        this.primaryPane,
        this.divider,
        this.secondaryPane
      );
      this.handlePointerMoveBound = (event) => this.onPointerMove(event);
      this.handlePointerUpBound = () => this.stopDrag();
      this.applyRatio();
    }
    getRatio() {
      return this.ratio;
    }
    setRatio(nextRatio) {
      const width = this.element.getBoundingClientRect().width;
      const clamped = this.clampRatio(nextRatio, width);
      if (clamped === this.ratio) return;
      this.ratio = clamped;
      this.applyRatio();
      this.onRatioChange?.(this.ratio);
    }
    setActivePane(pane) {
      this.element.dataset.activePane = pane;
    }
    getActivePane() {
      return this.element.dataset.activePane === "secondary" ? "secondary" : "primary";
    }
    dispose() {
      this.stopDrag();
    }
    clampRatio(candidate, containerWidth) {
      let min = this.minRatio;
      let max = this.maxRatio;
      if (containerWidth > 0) {
        const minByPx = this.minPrimaryPx / containerWidth;
        const maxByPx = 1 - this.minSecondaryPx / containerWidth;
        if (minByPx < maxByPx) {
          min = Math.max(min, minByPx);
          max = Math.min(max, maxByPx);
        }
      }
      if (min > max) {
        return this.minRatio;
      }
      return Math.round(Math.max(min, Math.min(max, candidate)) * 1e3) / 1e3;
    }
    applyRatio() {
      const pct = (this.ratio * 100).toFixed(2);
      this.element.style.setProperty("--k8s-split-primary", `${pct}%`);
      this.divider.setAttribute("aria-valuenow", String(Math.round(this.ratio * 100)));
    }
    startDrag(event) {
      event.preventDefault();
      this.dragging = true;
      this.element.classList.add("is-dragging");
      window.addEventListener("pointermove", this.handlePointerMoveBound);
      window.addEventListener("pointerup", this.handlePointerUpBound);
      window.addEventListener("pointercancel", this.handlePointerUpBound);
    }
    onPointerMove(event) {
      if (!this.dragging) return;
      const rect = this.element.getBoundingClientRect();
      if (rect.width <= 0) return;
      const isRtl = document.documentElement.dir === "rtl";
      const rawOffset = isRtl ? rect.right - event.clientX : event.clientX - rect.left;
      this.setRatio(rawOffset / rect.width);
    }
    stopDrag() {
      if (!this.dragging) return;
      this.dragging = false;
      this.element.classList.remove("is-dragging");
      window.removeEventListener("pointermove", this.handlePointerMoveBound);
      window.removeEventListener("pointerup", this.handlePointerUpBound);
      window.removeEventListener("pointercancel", this.handlePointerUpBound);
    }
    handleKeyDown(event) {
      const step = event.shiftKey ? 0.08 : 0.02;
      const isRtl = document.documentElement.dir === "rtl";
      const shrinkKey = isRtl ? "ArrowRight" : "ArrowLeft";
      const growKey = isRtl ? "ArrowLeft" : "ArrowRight";
      if (event.key === shrinkKey) {
        event.preventDefault();
        this.setRatio(this.ratio - step);
      } else if (event.key === growKey) {
        event.preventDefault();
        this.setRatio(this.ratio + step);
      } else if (event.key === "Home") {
        event.preventDefault();
        this.setRatio(this.minRatio);
      } else if (event.key === "End") {
        event.preventDefault();
        this.setRatio(this.maxRatio);
      }
    }
  };

  // src/shared/tree-types.ts
  var EXPLORER_GROUP_SPECS = Object.freeze([
    { key: "namespaces", label: "Namespaces", icon: "namespace" },
    { key: "nodes", label: "Nodes", icon: "node" },
    { key: "workloads", label: "Workloads", icon: "workload" },
    { key: "network", label: "Network", icon: "network" },
    { key: "storage", label: "Storage", icon: "storage" },
    { key: "configuration", label: "Configuration", icon: "config" },
    { key: "custom-resources", label: "Custom Resources", icon: "crd" },
    { key: "helm-releases", label: "Helm Releases", icon: "helm" }
  ]);

  // src/panel/ui/dialog.ts
  var dialogIdCounter = 0;
  function getFocusableElements(container) {
    const selector = [
      "button:not([disabled])",
      "input:not([disabled])",
      "textarea:not([disabled])",
      "select:not([disabled])",
      "a[href]",
      '[tabindex]:not([tabindex="-1"])'
    ].join(", ");
    return Array.from(container.querySelectorAll(selector)).filter(
      (el) => !el.hidden && el.getAttribute("aria-hidden") !== "true"
    );
  }
  var Modal = class {
    backdrop;
    dialog;
    onClose;
    previousFocus;
    closed = false;
    constructor(options) {
      this.onClose = options.onClose;
      this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialogIdCounter += 1;
      const titleId = `k8s-dialog-title-${dialogIdCounter}`;
      const closeBtn = h(
        "button",
        {
          type: "button",
          className: "k8s-icon-btn",
          title: "Close",
          attrs: { "aria-label": "Close dialog" },
          onClick: () => this.close()
        },
        createIcon("close", "", 14)
      );
      const header = h(
        "div",
        { className: "k8s-modal-header" },
        h("h2", { id: titleId, className: "k8s-modal-title" }, options.title),
        closeBtn
      );
      const bodyNodes = Array.isArray(options.body) ? options.body : [options.body];
      const bodyEl = h("div", { className: "k8s-modal-body" }, ...bodyNodes);
      const footerEl = options.footer && options.footer.length > 0 ? h("div", { className: "k8s-modal-footer" }, ...options.footer) : null;
      this.dialog = h(
        "div",
        {
          className: `k8s-modal k8s-modal-${options.width ?? "md"}`,
          role: "dialog",
          tabIndex: -1,
          attrs: {
            "aria-modal": "true",
            "aria-labelledby": titleId
          },
          onKeyDown: (event) => this.handleKeyDown(event)
        },
        header,
        bodyEl,
        footerEl
      );
      this.backdrop = h(
        "div",
        {
          className: "k8s-modal-backdrop",
          onClick: (event) => {
            if (options.closeOnBackdrop !== false && event.target === this.backdrop) {
              this.close();
            }
          }
        },
        this.dialog
      );
    }
    open(parent = document.body) {
      if (this.closed) return;
      parent.appendChild(this.backdrop);
      const focusables = getFocusableElements(this.dialog);
      const initialTarget = focusables.find((el) => el.tagName === "INPUT" || el.tagName === "TEXTAREA") ?? focusables[0];
      if (initialTarget) {
        initialTarget.focus();
      } else {
        this.dialog.focus();
      }
    }
    close() {
      if (this.closed) return;
      this.closed = true;
      this.backdrop.remove();
      if (this.previousFocus && this.previousFocus.isConnected) {
        this.previousFocus.focus();
      }
      this.onClose?.();
    }
    isOpen() {
      return !this.closed && this.backdrop.isConnected;
    }
    handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        this.close();
        return;
      }
      if (event.key === "Tab") {
        const focusables = getFocusableElements(this.dialog);
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (event.shiftKey) {
          if (active === first || !this.dialog.contains(active)) {
            event.preventDefault();
            last?.focus();
          }
        } else if (active === last || !this.dialog.contains(active)) {
          event.preventDefault();
          first?.focus();
        }
      }
    }
  };
  function openConfirmDialog(options, parent = document.body) {
    let resolved = false;
    let resolvePromise;
    const promise = new Promise((resolve) => {
      resolvePromise = resolve;
    });
    const finish = (value, modal2) => {
      if (resolved) return;
      resolved = true;
      modal2.close();
      resolvePromise(value);
    };
    const confirmBtn = h(
      "button",
      {
        type: "button",
        className: options.danger ? "k8s-btn k8s-btn-danger" : "k8s-btn k8s-btn-primary",
        disabled: Boolean(options.requireExactMatch),
        onClick: () => finish(true, modal)
      },
      options.confirmLabel ?? "Confirm"
    );
    const cancelBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn",
        onClick: () => finish(false, modal)
      },
      options.cancelLabel ?? "Cancel"
    );
    const bodyNodes = [
      h("p", { className: "k8s-modal-message" }, options.message)
    ];
    if (options.requireExactMatch) {
      const expected = options.requireExactMatch;
      const matchInput = h("input", {
        type: "text",
        className: "k8s-input k8s-mono",
        placeholder: expected,
        attrs: {
          "aria-label": options.matchPrompt ?? `Type ${expected} to confirm`,
          autocomplete: "off",
          spellcheck: "false"
        },
        onInput: (event) => {
          const val = event.target.value;
          confirmBtn.disabled = val !== expected;
        },
        onKeyDown: (event) => {
          if (event.key === "Enter" && !confirmBtn.disabled) {
            event.preventDefault();
            finish(true, modal);
          }
        }
      });
      bodyNodes.push(
        h(
          "label",
          { className: "k8s-field" },
          h(
            "span",
            { className: "k8s-field-label" },
            options.matchPrompt ?? `Type "${expected}" to confirm:`
          ),
          matchInput
        )
      );
    }
    const modal = new Modal({
      title: options.title,
      body: bodyNodes,
      footer: [cancelBtn, confirmBtn],
      width: "sm",
      onClose: () => {
        if (!resolved) {
          resolved = true;
          resolvePromise(false);
        }
      }
    });
    modal.open(parent);
    return { modal, promise };
  }

  // src/panel/ui/tree.ts
  function computeFlippedPosition(anchorX, anchorY, popupWidth, popupHeight, viewport, margin = 8) {
    let left = anchorX;
    let top = anchorY;
    let flippedX = false;
    let flippedY = false;
    if (left + popupWidth + margin > viewport.width) {
      left = Math.max(margin, anchorX - popupWidth);
      flippedX = true;
    }
    if (top + popupHeight + margin > viewport.height) {
      top = Math.max(margin, anchorY - popupHeight);
      flippedY = true;
    }
    left = Math.max(margin, Math.min(left, Math.max(margin, viewport.width - popupWidth - margin)));
    top = Math.max(margin, Math.min(top, Math.max(margin, viewport.height - popupHeight - margin)));
    return { left, top, flippedX, flippedY };
  }
  var Tree = class {
    element;
    options;
    nodes = [];
    flatRows = [];
    selectedId = null;
    focusedId = null;
    expandedIds = /* @__PURE__ */ new Set();
    rowElements = /* @__PURE__ */ new Map();
    activeMenu = null;
    activeTooltip = null;
    onDocumentPointerDown;
    onDocumentKeyDown;
    constructor(options) {
      this.options = options;
      this.element = h("div", {
        className: "k8s-tree",
        role: "tree",
        attrs: {
          "aria-label": options.ariaLabel
        },
        onKeyDown: (event) => this.handleTreeKeyDown(event)
      });
      this.onDocumentPointerDown = (event) => {
        if (this.activeMenu && event.target instanceof Node && !this.activeMenu.contains(event.target)) {
          this.closeContextMenu();
        }
      };
      this.onDocumentKeyDown = (event) => {
        if (event.key === "Escape") {
          this.closeContextMenu();
          this.hideTooltip();
        }
      };
      document.addEventListener("pointerdown", this.onDocumentPointerDown);
      document.addEventListener("keydown", this.onDocumentKeyDown);
    }
    setNodes(nodes) {
      this.nodes = nodes;
      this.syncInitialExpanded(nodes);
      this.render();
    }
    getNodes() {
      return this.nodes;
    }
    getSelectedId() {
      return this.selectedId;
    }
    getFocusedId() {
      return this.focusedId;
    }
    isExpanded(id) {
      return this.expandedIds.has(id);
    }
    selectNode(id, focus = false) {
      this.selectedId = id;
      if (id) {
        this.focusedId = id;
      }
      this.render();
      if (focus && id) {
        this.rowElements.get(id)?.focus();
      }
      if (id) {
        const found = this.findNodeById(this.nodes, id);
        if (found) {
          this.options.onSelect?.(found);
        }
      }
    }
    setExpanded(id, expanded, notify = true) {
      const node = this.findNodeById(this.nodes, id);
      if (!node || !this.isNodeExpandable(node)) {
        return;
      }
      const wasExpanded = this.expandedIds.has(id);
      if (wasExpanded === expanded) {
        return;
      }
      if (expanded) {
        this.expandedIds.add(id);
      } else {
        this.expandedIds.delete(id);
      }
      node.expanded = expanded;
      this.render();
      if (notify) {
        this.options.onToggleExpand?.(node, expanded);
      }
    }
    toggleExpand(id) {
      this.setExpanded(id, !this.expandedIds.has(id), true);
    }
    collapseAll() {
      this.expandedIds.clear();
      const clearExpandedFlag = (list) => {
        for (const item of list) {
          item.expanded = false;
          if (item.children) {
            clearExpandedFlag(item.children);
          }
        }
      };
      clearExpandedFlag(this.nodes);
      this.render();
    }
    updateNodeState(id, state, stateMessage) {
      const node = this.findNodeById(this.nodes, id);
      if (!node) return;
      node.state = state;
      node.stateMessage = stateMessage;
      this.render();
    }
    openContextMenuForNode(node, clientX, clientY) {
      this.closeContextMenu();
      const actions = this.options.getContextActions ? this.options.getContextActions(node) : node.contextActions ?? [];
      if (actions.length === 0) {
        return;
      }
      const menu = h("div", {
        className: "k8s-context-menu",
        role: "menu",
        attrs: { "aria-label": `Actions for ${node.label}` }
      });
      const buttons = [];
      for (const action of actions) {
        const btn = h(
          "button",
          {
            type: "button",
            className: action.danger ? "k8s-menu-item k8s-menu-item-danger" : "k8s-menu-item",
            role: "menuitem",
            disabled: action.disabled,
            onClick: (event) => {
              event.stopPropagation();
              this.closeContextMenu();
              action.onSelect(node);
            }
          },
          action.icon ? createIcon(action.icon, "k8s-menu-item-icon", 14) : null,
          h("span", { className: "k8s-menu-item-label" }, action.label)
        );
        buttons.push(btn);
        menu.appendChild(btn);
      }
      menu.addEventListener("keydown", (event) => {
        const enabled = buttons.filter((b) => !b.disabled);
        if (enabled.length === 0) return;
        const currentIdx = enabled.indexOf(document.activeElement);
        if (event.key === "ArrowDown") {
          event.preventDefault();
          enabled[(currentIdx + 1) % enabled.length]?.focus();
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          enabled[(currentIdx - 1 + enabled.length) % enabled.length]?.focus();
        } else if (event.key === "Home") {
          event.preventDefault();
          enabled[0]?.focus();
        } else if (event.key === "End") {
          event.preventDefault();
          enabled[enabled.length - 1]?.focus();
        } else if (event.key === "Escape") {
          event.preventDefault();
          this.closeContextMenu();
          this.rowElements.get(node.id)?.focus();
        } else if (event.key === "Tab") {
          this.closeContextMenu();
        }
      });
      document.body.appendChild(menu);
      const rect = menu.getBoundingClientRect();
      const width = rect.width || 188;
      const height = rect.height || Math.max(36, actions.length * 28 + 8);
      const viewport = {
        width: window.innerWidth || 800,
        height: window.innerHeight || 600
      };
      const pos = computeFlippedPosition(clientX, clientY, width, height, viewport);
      menu.style.left = `${pos.left}px`;
      menu.style.top = `${pos.top}px`;
      menu.dataset.flippedX = String(pos.flippedX);
      menu.dataset.flippedY = String(pos.flippedY);
      this.activeMenu = menu;
      buttons.find((b) => !b.disabled)?.focus();
    }
    closeContextMenu() {
      if (this.activeMenu) {
        this.activeMenu.remove();
        this.activeMenu = null;
      }
    }
    showTooltip(text, anchor) {
      this.hideTooltip();
      if (!text) return;
      const tip = h(
        "div",
        {
          className: "k8s-tooltip",
          role: "tooltip"
        },
        text
      );
      document.body.appendChild(tip);
      const anchorRect = anchor.getBoundingClientRect();
      const tipRect = tip.getBoundingClientRect();
      const width = tipRect.width || 220;
      const height = tipRect.height || 32;
      const viewport = {
        width: window.innerWidth || 800,
        height: window.innerHeight || 600
      };
      const pos = computeFlippedPosition(anchorRect.left + 12, anchorRect.bottom + 6, width, height, viewport);
      tip.style.left = `${pos.left}px`;
      tip.style.top = `${pos.top}px`;
      this.activeTooltip = tip;
    }
    hideTooltip() {
      if (this.activeTooltip) {
        this.activeTooltip.remove();
        this.activeTooltip = null;
      }
    }
    dispose() {
      this.closeContextMenu();
      this.hideTooltip();
      document.removeEventListener("pointerdown", this.onDocumentPointerDown);
      document.removeEventListener("keydown", this.onDocumentKeyDown);
    }
    syncInitialExpanded(list) {
      for (const node of list) {
        if (node.expanded) {
          this.expandedIds.add(node.id);
        }
        if (node.children) {
          this.syncInitialExpanded(node.children);
        }
      }
    }
    isNodeExpandable(node) {
      return Boolean(node.expandable || node.children && node.children.length > 0);
    }
    findNodeById(list, id) {
      for (const node of list) {
        if (node.id === id) return node;
        if (node.children) {
          const match = this.findNodeById(node.children, id);
          if (match) return match;
        }
      }
      return void 0;
    }
    flattenRows() {
      const out = [];
      const visit = (list, parentId, level) => {
        const setSize = list.length;
        list.forEach((node, idx) => {
          out.push({
            node,
            parentId,
            level,
            posInSet: idx + 1,
            setSize,
            kind: "node"
          });
          if (this.isNodeExpandable(node) && this.expandedIds.has(node.id)) {
            const children = node.children ?? [];
            if (children.length > 0) {
              visit(children, node.id, level + 1);
            } else if (node.state === "loading" || node.state === "empty" || node.state === "failed") {
              const placeholderLabel = node.state === "loading" ? node.stateMessage ?? "Loading..." : node.state === "failed" ? node.stateMessage ?? "Failed to load" : node.stateMessage ?? "No items";
              out.push({
                node: {
                  id: `${node.id}::__placeholder__`,
                  label: placeholderLabel,
                  state: node.state,
                  tone: node.state === "failed" ? "error" : "muted"
                },
                parentId: node.id,
                level: level + 1,
                posInSet: 1,
                setSize: 1,
                kind: "placeholder"
              });
            }
          }
        });
      };
      visit(this.nodes, null, 1);
      return out;
    }
    render() {
      clear(this.element);
      this.rowElements.clear();
      this.flatRows = this.flattenRows();
      const interactiveRows = this.flatRows.filter((row) => row.kind === "node");
      if (interactiveRows.length === 0) {
        this.element.appendChild(
          h("div", { className: "k8s-tree-empty" }, this.options.emptyLabel ?? "No resources found")
        );
        return;
      }
      if (!this.focusedId || !interactiveRows.some((r) => r.node.id === this.focusedId)) {
        this.focusedId = this.selectedId && interactiveRows.some((r) => r.node.id === this.selectedId) ? this.selectedId : interactiveRows[0]?.node.id ?? null;
      }
      for (const row of this.flatRows) {
        const { node, level, posInSet, setSize, kind } = row;
        const indentPx = (level - 1) * 16 + 6;
        if (kind === "placeholder") {
          const placeholderEl = h(
            "div",
            {
              className: `k8s-tree-row k8s-tree-row-placeholder k8s-tree-state-${node.state ?? "empty"}`,
              style: { "padding-inline-start": `${indentPx + 18}px` },
              dataset: { state: node.state ?? "empty" }
            },
            node.state === "loading" ? createIcon("spinner", "k8s-spin", 14) : null,
            h("span", { className: "k8s-tree-label" }, node.label)
          );
          this.element.appendChild(placeholderEl);
          continue;
        }
        const expandable = this.isNodeExpandable(node);
        const expanded = expandable && this.expandedIds.has(node.id);
        const isSelected = this.selectedId === node.id;
        const isFocused = this.focusedId === node.id;
        const nodeState = node.state ?? "idle";
        const chevronControl = expandable ? h(
          "button",
          {
            type: "button",
            className: "k8s-tree-chevron",
            tabIndex: -1,
            attrs: {
              "aria-label": expanded ? `Collapse ${node.label}` : `Expand ${node.label}`
            },
            onClick: (event) => {
              event.stopPropagation();
              this.focusedId = node.id;
              this.toggleExpand(node.id);
            },
            onDblClick: (event) => {
              event.stopPropagation();
            }
          },
          nodeState === "loading" ? createIcon("spinner", "k8s-spin", 14) : createIcon(expanded ? "chevron-down" : "chevron-right", expanded ? "" : "k8s-icon-rtl-flip", 14)
        ) : h("span", { className: "k8s-tree-chevron-spacer", attrs: { "aria-hidden": "true" } });
        const iconEl = node.icon ? createIcon(node.icon, `k8s-tree-node-icon k8s-tone-${node.tone ?? "neutral"}`, 15) : null;
        const actionsEl = node.inlineActions && node.inlineActions.length > 0 ? h(
          "span",
          { className: "k8s-tree-actions" },
          ...node.inlineActions.map(
            (action) => h(
              "button",
              {
                type: "button",
                className: action.danger ? "k8s-tree-action-btn k8s-danger" : "k8s-tree-action-btn",
                title: action.label,
                tabIndex: -1,
                disabled: action.disabled,
                attrs: { "aria-label": action.label },
                onClick: (event) => {
                  event.stopPropagation();
                  action.onSelect(node);
                }
              },
              action.icon ? createIcon(action.icon, "", 13) : action.label
            )
          )
        ) : null;
        const stateTag = nodeState === "stale" ? h("span", { className: "k8s-tree-state-pill k8s-tree-state-stale" }, "stale") : nodeState === "failed" ? h("span", { className: "k8s-tree-state-pill k8s-tree-state-failed" }, "failed") : null;
        const rowEl = h(
          "div",
          {
            className: [
              "k8s-tree-row",
              isSelected ? "is-selected" : "",
              nodeState !== "idle" ? `k8s-tree-state-${nodeState}` : ""
            ].filter(Boolean).join(" "),
            role: "treeitem",
            tabIndex: isFocused ? 0 : -1,
            style: { "padding-inline-start": `${indentPx}px` },
            dataset: {
              nodeId: node.id,
              level: String(level),
              state: nodeState
            },
            attrs: {
              "aria-level": level,
              "aria-posinset": posInSet,
              "aria-setsize": setSize,
              "aria-selected": String(isSelected),
              "aria-expanded": expandable ? String(expanded) : void 0,
              "aria-busy": nodeState === "loading" ? "true" : void 0
            },
            onClick: () => {
              this.closeContextMenu();
              this.selectNode(node.id, true);
            },
            onDblClick: (event) => {
              event.preventDefault();
              window.getSelection?.()?.removeAllRanges();
              if (expandable) {
                this.toggleExpand(node.id);
              } else {
                this.options.onActivate?.(node);
              }
            },
            onContextMenu: (event) => {
              event.preventDefault();
              this.selectNode(node.id, false);
              this.openContextMenuForNode(node, event.clientX, event.clientY);
            },
            onMouseEnter: (event) => {
              if (node.tooltip && event.currentTarget instanceof HTMLElement) {
                this.showTooltip(node.tooltip, event.currentTarget);
              }
            },
            onMouseLeave: () => {
              this.hideTooltip();
            },
            onFocus: () => {
              this.focusedId = node.id;
              this.updateRovingTabIndex();
            }
          },
          chevronControl,
          iconEl,
          h("span", { className: "k8s-tree-label" }, node.label),
          node.description ? h("span", { className: "k8s-tree-desc" }, node.description) : null,
          stateTag,
          actionsEl
        );
        this.rowElements.set(node.id, rowEl);
        this.element.appendChild(rowEl);
      }
    }
    updateRovingTabIndex() {
      for (const [id, el] of this.rowElements.entries()) {
        el.tabIndex = id === this.focusedId ? 0 : -1;
      }
    }
    handleTreeKeyDown(event) {
      if (event.target instanceof Element && event.target.closest("button")) {
        return;
      }
      const interactiveRows = this.flatRows.filter((row) => row.kind === "node");
      if (interactiveRows.length === 0) return;
      const currentIndex = Math.max(
        0,
        interactiveRows.findIndex((row) => row.node.id === this.focusedId)
      );
      const currentRow = interactiveRows[currentIndex];
      if (!currentRow) return;
      const focusRowAt = (index) => {
        const target = interactiveRows[index];
        if (!target) return;
        this.focusedId = target.node.id;
        this.updateRovingTabIndex();
        this.rowElements.get(target.node.id)?.focus();
      };
      switch (event.key) {
        case "ArrowDown": {
          event.preventDefault();
          focusRowAt(Math.min(interactiveRows.length - 1, currentIndex + 1));
          break;
        }
        case "ArrowUp": {
          event.preventDefault();
          focusRowAt(Math.max(0, currentIndex - 1));
          break;
        }
        case "Home": {
          event.preventDefault();
          focusRowAt(0);
          break;
        }
        case "End": {
          event.preventDefault();
          focusRowAt(interactiveRows.length - 1);
          break;
        }
        case "ArrowRight": {
          event.preventDefault();
          const node = currentRow.node;
          if (!this.isNodeExpandable(node)) return;
          if (!this.expandedIds.has(node.id)) {
            this.setExpanded(node.id, true, true);
            this.rowElements.get(node.id)?.focus();
          } else if (currentIndex + 1 < interactiveRows.length) {
            const next = interactiveRows[currentIndex + 1];
            if (next && next.parentId === node.id) {
              focusRowAt(currentIndex + 1);
            }
          }
          break;
        }
        case "ArrowLeft": {
          event.preventDefault();
          const node = currentRow.node;
          if (this.isNodeExpandable(node) && this.expandedIds.has(node.id)) {
            this.setExpanded(node.id, false, true);
            this.rowElements.get(node.id)?.focus();
          } else if (currentRow.parentId) {
            const parentIdx = interactiveRows.findIndex((r) => r.node.id === currentRow.parentId);
            if (parentIdx >= 0) {
              focusRowAt(parentIdx);
            }
          }
          break;
        }
        case "Enter": {
          event.preventDefault();
          this.selectNode(currentRow.node.id, true);
          this.options.onActivate?.(currentRow.node);
          break;
        }
        case " ": {
          event.preventDefault();
          this.selectNode(currentRow.node.id, true);
          break;
        }
        case "ContextMenu":
        case "F10": {
          if (event.key === "F10" && !event.shiftKey) return;
          event.preventDefault();
          const el = this.rowElements.get(currentRow.node.id);
          const rect = el?.getBoundingClientRect();
          this.openContextMenuForNode(
            currentRow.node,
            rect ? rect.left + 24 : 24,
            rect ? rect.bottom : 24
          );
          break;
        }
        default:
          break;
      }
    }
  };

  // src/panel/views/inspector-events-watch.ts
  var MAX_RECENT_DELTAS = 150;
  function formatEventTime(ev) {
    const iso = ev.lastTimestamp ?? ev.eventTime ?? ev.firstTimestamp;
    if (!iso) return "-";
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return iso;
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1e3));
    if (diffSec < 60) return `${diffSec}s`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    return `${Math.floor(diffHr / 24)}d`;
  }
  var EventsView = class {
    element;
    bridge;
    toasts;
    getLocale;
    context = "";
    namespace;
    involvedObjectName;
    involvedObjectUid;
    listResourceVersion;
    events = [];
    followWatchId = null;
    expired = false;
    errorMessage = null;
    loading = false;
    constructor(options) {
      this.bridge = options.bridge;
      this.toasts = options.toasts;
      this.getLocale = options.getLocale;
      this.element = h("div", { className: "k8s-events-view" });
      this.render();
    }
    getEvents() {
      return this.events;
    }
    isFollowing() {
      return this.followWatchId !== null;
    }
    async loadEvents(params) {
      if (this.followWatchId && (params.context !== this.context || params.namespace !== this.namespace)) {
        await this.stopFollow();
      }
      this.context = params.context;
      this.namespace = params.namespace;
      this.involvedObjectName = params.involvedObjectName;
      this.involvedObjectUid = params.involvedObjectUid;
      this.errorMessage = null;
      this.expired = false;
      this.loading = true;
      this.render();
      const res = await this.bridge.op(
        {
          op: "events.list",
          context: params.context,
          namespace: params.namespace,
          params: {
            context: params.context,
            namespace: params.namespace,
            involvedObjectName: params.involvedObjectName,
            involvedObjectUid: params.involvedObjectUid
          }
        },
        { scope: "events:list" }
      );
      if (res.stale) return;
      this.loading = false;
      if (!res.response.ok) {
        this.errorMessage = res.response.error.message;
        this.render();
        return;
      }
      this.events = [...res.response.data.events];
      this.listResourceVersion = res.response.data.listResourceVersion;
      this.expired = Boolean(res.response.data.expired);
      this.render();
      if (params.follow) {
        await this.startFollow();
      }
    }
    async startFollow() {
      if (!this.context) return;
      const res = await this.bridge.op(
        {
          op: "events.follow",
          context: this.context,
          namespace: this.namespace,
          params: {
            context: this.context,
            namespace: this.namespace,
            resourceVersion: this.listResourceVersion
          }
        },
        { scope: "events:follow" }
      );
      if (res.stale) return;
      if (!res.response.ok) {
        this.toasts.show({ message: res.response.error.message, tone: "error" });
        return;
      }
      this.followWatchId = res.response.data.watchId;
      if (res.response.data.resourceVersion) {
        this.listResourceVersion = res.response.data.resourceVersion;
      }
      this.render();
    }
    async stopFollow() {
      const id = this.followWatchId;
      this.followWatchId = null;
      if (id) {
        await this.bridge.op(
          { op: "watch.delete", params: { watchId: id } },
          { scope: `watch:delete:${id}`, bindEpoch: false }
        );
      }
      this.render();
    }
    handleStreamEvent(payload) {
      if (payload.kind !== "events" || !this.followWatchId || payload.streamId !== this.followWatchId) {
        return;
      }
      if (payload.expired) {
        this.expired = true;
      } else if (payload.status === "active") {
        this.expired = false;
      }
      if (payload.resourceVersion) {
        this.listResourceVersion = payload.resourceVersion;
      }
      const deltas = payload.items ?? [];
      if (deltas.length > 0) {
        const byUid = new Map(this.events.map((ev) => [ev.uid, ev]));
        for (const delta of deltas) {
          if (!delta.event) continue;
          if (this.involvedObjectName && delta.event.involvedName && delta.event.involvedName !== this.involvedObjectName) {
            continue;
          }
          if (this.involvedObjectUid && delta.event.involvedUid && delta.event.involvedUid !== this.involvedObjectUid) {
            continue;
          }
          if (delta.type === "DELETED") {
            byUid.delete(delta.event.uid);
          } else {
            byUid.set(delta.event.uid, delta.event);
          }
        }
        this.events = [...byUid.values()].sort((a, b) => b.sortTimestamp - a.sortTimestamp).slice(0, 500);
      }
      if (payload.done) {
        this.followWatchId = null;
      }
      this.render();
    }
    reset() {
      this.followWatchId = null;
      this.events = [];
      this.expired = false;
      this.errorMessage = null;
      this.render();
    }
    dispose() {
      if (this.followWatchId) {
        void this.stopFollow();
      }
    }
    render() {
      const locale = this.getLocale();
      clear(this.element);
      const toolbar = h(
        "div",
        { className: "k8s-inspector-toolbar" },
        h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            disabled: !this.context || this.loading,
            onClick: () => {
              void this.loadEvents({
                context: this.context,
                namespace: this.namespace,
                involvedObjectName: this.involvedObjectName,
                involvedObjectUid: this.involvedObjectUid
              });
            }
          },
          createIcon("refresh", "", 12),
          t(locale, "inspector.refresh")
        ),
        this.followWatchId ? h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs k8s-btn-danger",
            onClick: () => {
              void this.stopFollow();
            }
          },
          createIcon("stop", "", 12),
          t(locale, "events.stopFollow")
        ) : h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs k8s-btn-primary",
            disabled: !this.context,
            onClick: () => {
              void this.startFollow();
            }
          },
          createIcon("events", "", 12),
          t(locale, "events.follow")
        ),
        this.namespace ? h("span", { className: "k8s-badge k8s-mono" }, this.namespace) : null,
        this.followWatchId ? h("span", { className: "k8s-badge k8s-badge-ready" }, t(locale, "watch.statusActive")) : null
      );
      this.element.appendChild(toolbar);
      if (this.expired) {
        this.element.appendChild(
          h("div", { className: "k8s-notice k8s-notice-warning", role: "status" }, t(locale, "events.expired"))
        );
      }
      if (this.errorMessage) {
        this.element.appendChild(
          createErrorState({
            title: t(locale, "inspector.tabEvents"),
            description: this.errorMessage,
            actionLabel: t(locale, "app.retry"),
            onAction: () => {
              void this.loadEvents({
                context: this.context,
                namespace: this.namespace,
                involvedObjectName: this.involvedObjectName,
                involvedObjectUid: this.involvedObjectUid
              });
            }
          })
        );
        return;
      }
      const table = new Table({
        ariaLabel: t(locale, "inspector.tabEvents"),
        emptyLabel: t(locale, "events.empty"),
        getRowId: (ev) => ev.uid,
        columns: [
          {
            key: "type",
            label: t(locale, "events.colType"),
            sortable: true,
            getValue: (ev) => ev.type,
            renderCell: (ev) => h(
              "span",
              {
                className: ev.type === "Warning" ? "k8s-badge k8s-badge-warning" : "k8s-badge"
              },
              ev.type
            )
          },
          { key: "reason", label: t(locale, "events.colReason"), sortable: true, getValue: (ev) => ev.reason },
          {
            key: "object",
            label: t(locale, "events.colObject"),
            mono: true,
            sortable: true,
            getValue: (ev) => ev.involvedKind ? `${ev.involvedKind}/${ev.involvedName ?? ""}` : ev.involvedName ?? "-"
          },
          {
            key: "count",
            label: t(locale, "events.colCount"),
            align: "end",
            mono: true,
            sortable: true,
            getValue: (ev) => ev.count
          },
          {
            key: "age",
            label: t(locale, "events.colAge"),
            sortable: true,
            getValue: (ev) => formatEventTime(ev)
          },
          { key: "message", label: t(locale, "events.colMessage"), getValue: (ev) => ev.message }
        ]
      });
      table.setRows(this.events);
      this.element.appendChild(table.element);
    }
  };
  var WatchesView = class {
    element;
    bridge;
    toasts;
    getLocale;
    onWatchCountChange;
    watches = [];
    recentDeltas = [];
    constructor(options) {
      this.bridge = options.bridge;
      this.toasts = options.toasts;
      this.getLocale = options.getLocale;
      this.onWatchCountChange = options.onWatchCountChange;
      this.element = h("div", { className: "k8s-watches-view" });
      this.render();
    }
    getWatches() {
      return this.watches;
    }
    async refreshList(context) {
      const res = await this.bridge.op(
        { op: "watch.list", params: context ? { context } : {} },
        { scope: "watch:list", bindEpoch: false }
      );
      if (res.stale || !res.response.ok) return;
      this.watches = res.response.data.watches;
      this.onWatchCountChange?.(this.watches.length);
      this.render();
    }
    async addWatchForNode(node) {
      const locale = this.getLocale();
      const isBranch = node.kind === "group" || node.kind === "subgroup" || node.kind === "crd";
      const res = await this.bridge.op(
        {
          op: "watch.add",
          context: node.context,
          namespace: node.namespace,
          params: {
            context: node.context,
            targetKind: isBranch ? "branch" : "object",
            label: node.namespace ? `${node.label} (${node.namespace})` : node.label,
            namespace: node.namespace,
            nodeKind: node.kind,
            resource: node.resource
          }
        },
        { scope: `watch:add:${node.id}` }
      );
      if (res.stale) return null;
      if (!res.response.ok) {
        this.toasts.show({ message: res.response.error.message, tone: "error" });
        return null;
      }
      const item = res.response.data;
      this.watches = [...this.watches.filter((w) => w.watchId !== item.watchId), item];
      this.onWatchCountChange?.(this.watches.length);
      this.toasts.show({ message: t(locale, "watch.added", item.label), tone: "success" });
      this.render();
      return item;
    }
    async deleteWatch(watchId) {
      const locale = this.getLocale();
      const res = await this.bridge.op(
        { op: "watch.delete", params: { watchId } },
        { scope: `watch:delete:${watchId}`, bindEpoch: false }
      );
      if (res.stale) return;
      this.watches = this.watches.filter((w) => w.watchId !== watchId);
      this.onWatchCountChange?.(this.watches.length);
      if (res.response.ok) {
        this.toasts.show({ message: t(locale, "watch.deleted"), tone: "info" });
      }
      this.render();
    }
    handleStreamEvent(payload) {
      if (payload.kind !== "watch") return;
      const match = this.watches.find((w) => w.watchId === payload.streamId);
      if (match) {
        if (payload.done && payload.status === "stopped") {
          this.watches = this.watches.filter((w) => w.watchId !== payload.streamId);
          this.onWatchCountChange?.(this.watches.length);
          this.render();
          return;
        }
        if (payload.status) {
          match.status = payload.status;
        }
        if (payload.resourceVersion) {
          match.resourceVersion = payload.resourceVersion;
        }
        if (payload.error) {
          match.lastError = payload.error;
        }
        const items = payload.items ?? [];
        if (items.length > 0) {
          match.eventCount += items.length;
          match.lastEventAt = Date.now();
          for (const item of items) {
            this.recentDeltas.unshift({ ...item, watchLabel: match.label });
          }
          if (this.recentDeltas.length > MAX_RECENT_DELTAS) {
            this.recentDeltas.length = MAX_RECENT_DELTAS;
          }
        }
        this.render();
      }
    }
    reset() {
      this.watches = [];
      this.recentDeltas = [];
      this.onWatchCountChange?.(0);
      this.render();
    }
    renderStatusBadge(status) {
      const locale = this.getLocale();
      const map = {
        active: { cls: "k8s-badge k8s-badge-ready", text: t(locale, "watch.statusActive") },
        reconnecting: { cls: "k8s-badge k8s-badge-warning", text: t(locale, "watch.statusReconnecting") },
        resyncing: { cls: "k8s-badge k8s-badge-warning", text: t(locale, "watch.statusResyncing") },
        expired: { cls: "k8s-badge k8s-badge-warning", text: t(locale, "watch.statusExpired") },
        error: { cls: "k8s-badge k8s-badge-error", text: t(locale, "watch.statusError") },
        stopped: { cls: "k8s-badge", text: t(locale, "watch.statusStopped") }
      };
      const cfg = map[status] ?? map.stopped;
      return h("span", { className: cfg.cls }, cfg.text);
    }
    render() {
      const locale = this.getLocale();
      clear(this.element);
      if (this.watches.length === 0) {
        this.element.appendChild(
          createEmptyState({
            icon: "watch",
            title: t(locale, "inspector.tabWatches"),
            description: t(locale, "watch.empty")
          })
        );
        return;
      }
      const listEl = h(
        "div",
        { className: "k8s-watch-list" },
        ...this.watches.map(
          (w) => h(
            "div",
            { className: "k8s-watch-card", dataset: { watchId: w.watchId } },
            h(
              "div",
              { className: "k8s-watch-card-main" },
              h("span", { className: "k8s-watch-label" }, w.label),
              this.renderStatusBadge(w.status),
              h("span", { className: "k8s-muted-text k8s-mono" }, `rv:${w.resourceVersion ?? "-"}`),
              h("span", { className: "k8s-muted-text" }, `${w.eventCount} events`)
            ),
            h(
              "button",
              {
                type: "button",
                className: "k8s-btn k8s-btn-xs k8s-btn-danger",
                title: t(locale, "action.deleteWatch"),
                attrs: { "aria-label": t(locale, "action.deleteWatch") },
                onClick: () => {
                  void this.deleteWatch(w.watchId);
                }
              },
              createIcon("trash", "", 12),
              t(locale, "action.deleteWatch")
            )
          )
        )
      );
      this.element.appendChild(listEl);
      if (this.recentDeltas.length > 0) {
        this.element.appendChild(
          h("div", { className: "k8s-section-title" }, t(locale, "watch.recentChanges"))
        );
        const feed = h(
          "div",
          { className: "k8s-watch-feed k8s-code-pane", dir: "ltr" },
          ...this.recentDeltas.slice(0, 60).map(
            (d) => h(
              "div",
              { className: "k8s-watch-feed-row" },
              h("span", { className: "k8s-badge" }, d.type),
              h("span", { className: "k8s-muted-text" }, d.watchLabel),
              h("span", null, d.summary ?? d.name ?? "")
            )
          )
        );
        this.element.appendChild(feed);
      }
    }
  };

  // src/panel/views/inspector-logs.ts
  var MAX_PANEL_LOG_LINES = 3e3;
  var LogsView = class {
    element;
    bridge;
    toasts;
    getLocale;
    targetNode = null;
    pods = [];
    selectedPodName = "";
    selectedContainer = "";
    tailLines = 200;
    sinceSeconds = "";
    timestamps = false;
    previous = false;
    follow = false;
    wrapLines = false;
    filterText = "";
    sessionId = null;
    lastSeq = 0;
    lines = [];
    streaming = false;
    done = false;
    truncated = false;
    errorMessage = null;
    loading = false;
    outputEl = null;
    constructor(options) {
      this.bridge = options.bridge;
      this.toasts = options.toasts;
      this.getLocale = options.getLocale;
      this.element = h("div", { className: "k8s-logs-view" });
      this.render();
    }
    getSessionId() {
      return this.sessionId;
    }
    async loadForNode(node, autoStart = true) {
      await this.stopActiveSession();
      this.targetNode = node;
      this.pods = [];
      this.selectedPodName = "";
      this.selectedContainer = "";
      this.lines = [];
      this.lastSeq = 0;
      this.done = false;
      this.truncated = false;
      this.errorMessage = null;
      this.loading = true;
      this.render();
      if (!node.resource) {
        this.loading = false;
        this.render();
        return;
      }
      const res = await this.bridge.op(
        {
          op: "logs.targets",
          context: node.context,
          namespace: node.namespace,
          params: {
            context: node.context,
            resource: node.resource
          }
        },
        { scope: "logs:targets" }
      );
      if (res.stale) return;
      this.loading = false;
      if (!res.response.ok) {
        this.errorMessage = res.response.error.message;
        this.render();
        return;
      }
      this.pods = res.response.data.pods;
      if (res.response.data.warning && this.pods.length === 0) {
        this.errorMessage = res.response.data.warning;
      }
      if (this.pods.length > 0) {
        const firstPod = this.pods[0];
        this.selectedPodName = firstPod.name;
        this.selectedContainer = firstPod.containers[0]?.name ?? "";
        this.render();
        if (autoStart && this.selectedContainer) {
          await this.startSession();
        }
        return;
      }
      this.render();
    }
    async startSession() {
      if (!this.targetNode || !this.selectedPodName || !this.selectedContainer) {
        return;
      }
      await this.stopActiveSession();
      const selectedPod = this.pods.find((p) => p.name === this.selectedPodName);
      const ns = selectedPod?.namespace ?? this.targetNode.namespace ?? "default";
      const parsedSince = Number(this.sinceSeconds);
      this.lines = [];
      this.lastSeq = 0;
      this.done = false;
      this.truncated = false;
      this.errorMessage = null;
      this.loading = true;
      this.render();
      const res = await this.bridge.op(
        {
          op: "logs.start",
          context: this.targetNode.context,
          namespace: ns,
          params: {
            context: this.targetNode.context,
            namespace: ns,
            podName: this.selectedPodName,
            podUid: selectedPod?.uid,
            container: this.selectedContainer,
            tailLines: this.tailLines > 0 ? this.tailLines : void 0,
            sinceSeconds: this.sinceSeconds.trim().length > 0 && Number.isFinite(parsedSince) && parsedSince > 0 ? Math.trunc(parsedSince) : void 0,
            timestamps: this.timestamps,
            previous: this.previous,
            follow: this.follow
          }
        },
        { scope: "logs:start" }
      );
      if (res.stale) return;
      this.loading = false;
      if (!res.response.ok) {
        this.errorMessage = res.response.error.message;
        this.streaming = false;
        this.render();
        return;
      }
      const data = res.response.data;
      this.sessionId = data.sessionId;
      this.lastSeq = data.seq;
      this.lines = [...data.lines];
      this.done = data.done;
      this.truncated = data.truncated;
      this.streaming = data.follow && !data.done;
      this.errorMessage = data.error ?? null;
      this.render();
    }
    async catchup() {
      if (!this.sessionId) return;
      const res = await this.bridge.op(
        {
          op: "logs.catchup",
          params: {
            sessionId: this.sessionId,
            afterSeq: this.lastSeq
          }
        },
        { scope: "logs:catchup" }
      );
      if (res.stale || !res.response.ok) return;
      const data = res.response.data;
      if (data.lines.length > 0) {
        this.appendLines(data.lines);
      }
      this.lastSeq = Math.max(this.lastSeq, data.seq);
      this.done = data.done;
      this.truncated = this.truncated || data.truncated;
      if (data.done) this.streaming = false;
      if (data.error) this.errorMessage = data.error;
      this.render();
    }
    async stopActiveSession() {
      const id = this.sessionId;
      this.streaming = false;
      if (!id) return;
      this.sessionId = null;
      this.done = true;
      await this.bridge.op(
        { op: "logs.stop", params: { sessionId: id } },
        { scope: `logs:stop:${id}`, bindEpoch: false }
      );
    }
    handleStreamEvent(payload) {
      if (payload.kind !== "log" || !this.sessionId || payload.streamId !== this.sessionId) {
        return;
      }
      const incoming = payload.lines ?? [];
      if (payload.seq > this.lastSeq + Math.max(1, incoming.length) && incoming.length > 0) {
        void this.catchup();
        return;
      }
      if (incoming.length > 0) {
        this.appendLines(incoming);
      }
      this.lastSeq = Math.max(this.lastSeq, payload.seq);
      if (payload.truncated) this.truncated = true;
      if (payload.error) this.errorMessage = payload.error;
      if (payload.done) {
        this.done = true;
        this.streaming = false;
      }
      this.render();
    }
    reset() {
      this.sessionId = null;
      this.streaming = false;
      this.done = false;
      this.lines = [];
      this.lastSeq = 0;
      this.render();
    }
    dispose() {
      void this.stopActiveSession();
    }
    appendLines(newLines) {
      this.lines.push(...newLines);
      if (this.lines.length > MAX_PANEL_LOG_LINES) {
        this.lines.splice(0, this.lines.length - MAX_PANEL_LOG_LINES);
        this.truncated = true;
      }
    }
    getFilteredLines() {
      const needle = this.filterText.trim().toLowerCase();
      if (!needle) return this.lines;
      return this.lines.filter((line) => line.toLowerCase().includes(needle));
    }
    render() {
      const locale = this.getLocale();
      clear(this.element);
      const selectedPod = this.pods.find((p) => p.name === this.selectedPodName);
      const containers = selectedPod?.containers ?? [];
      const podSelect = h(
        "select",
        {
          className: "k8s-select",
          attrs: { "aria-label": t(locale, "logs.pod") },
          onChange: (ev) => {
            const select = ev.target;
            this.selectedPodName = select.value;
            const nextPod = this.pods.find((p) => p.name === this.selectedPodName);
            this.selectedContainer = nextPod?.containers[0]?.name ?? "";
            this.render();
          }
        },
        ...this.pods.map(
          (pod) => h(
            "option",
            {
              attrs: {
                value: pod.name,
                ...pod.name === this.selectedPodName ? { selected: "selected" } : {}
              }
            },
            pod.status ? `${pod.name} (${pod.status})` : pod.name
          )
        )
      );
      const catLabel = (cat) => cat === "init" ? t(locale, "logs.catInit") : cat === "ephemeral" ? t(locale, "logs.catEphemeral") : t(locale, "logs.catApp");
      const containerSelect = h(
        "select",
        {
          className: "k8s-select",
          attrs: { "aria-label": t(locale, "logs.container") },
          onChange: (ev) => {
            this.selectedContainer = ev.target.value;
          }
        },
        ...containers.map(
          (c) => h(
            "option",
            {
              attrs: {
                value: c.name,
                ...c.name === this.selectedContainer ? { selected: "selected" } : {}
              }
            },
            `${c.name} [${catLabel(c.category)}]`
          )
        )
      );
      const tailInput = h("input", {
        type: "number",
        className: "k8s-input k8s-input-num",
        value: String(this.tailLines),
        attrs: { min: "1", max: "10000", "aria-label": t(locale, "logs.tailLines") },
        onInput: (ev) => {
          const val = Number(ev.target.value);
          if (Number.isFinite(val) && val > 0) this.tailLines = Math.trunc(val);
        }
      });
      const sinceInput = h("input", {
        type: "number",
        className: "k8s-input k8s-input-num",
        value: this.sinceSeconds,
        placeholder: "s",
        attrs: { min: "1", "aria-label": t(locale, "logs.sinceSeconds") },
        onInput: (ev) => {
          this.sinceSeconds = ev.target.value;
        }
      });
      const makeCheckbox = (labelText, checked, onChange) => {
        const input = h("input", {
          type: "checkbox",
          onChange: (ev) => onChange(ev.target.checked)
        });
        input.checked = checked;
        return h("label", { className: "k8s-checkbox-label" }, input, h("span", null, labelText));
      };
      const filterInput = h("input", {
        type: "search",
        className: "k8s-input k8s-log-filter",
        value: this.filterText,
        placeholder: t(locale, "logs.filterPlaceholder"),
        attrs: { "aria-label": t(locale, "logs.filterPlaceholder") },
        onInput: (ev) => {
          this.filterText = ev.target.value;
          this.renderLinesOnly();
        }
      });
      const statusBadge = this.streaming ? h("span", { className: "k8s-badge k8s-badge-ready" }, t(locale, "logs.statusStreaming")) : this.truncated ? h("span", { className: "k8s-badge k8s-badge-warning" }, t(locale, "logs.statusTruncated")) : this.done && this.lines.length > 0 ? h("span", { className: "k8s-badge" }, t(locale, "logs.statusEof")) : null;
      const controlsBar = h(
        "div",
        { className: "k8s-inspector-toolbar" },
        this.pods.length > 0 ? h("label", { className: "k8s-field-inline" }, h("span", null, t(locale, "logs.pod")), podSelect) : null,
        containers.length > 0 ? h("label", { className: "k8s-field-inline" }, h("span", null, t(locale, "logs.container")), containerSelect) : null,
        h("label", { className: "k8s-field-inline" }, h("span", null, t(locale, "logs.tailLines")), tailInput),
        h("label", { className: "k8s-field-inline" }, h("span", null, t(locale, "logs.sinceSeconds")), sinceInput),
        makeCheckbox(t(locale, "logs.timestamps"), this.timestamps, (v) => {
          this.timestamps = v;
        }),
        makeCheckbox(t(locale, "logs.previous"), this.previous, (v) => {
          this.previous = v;
        }),
        makeCheckbox(t(locale, "logs.follow"), this.follow, (v) => {
          this.follow = v;
        })
      );
      const actionsBar = h(
        "div",
        { className: "k8s-inspector-toolbar" },
        this.streaming ? h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs k8s-btn-danger",
            onClick: () => {
              void this.stopActiveSession().then(() => this.render());
            }
          },
          createIcon("stop", "", 12),
          t(locale, "logs.stop")
        ) : h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs k8s-btn-primary",
            disabled: !this.selectedPodName || !this.selectedContainer || this.loading,
            onClick: () => {
              void this.startSession();
            }
          },
          createIcon("play", "", 12),
          this.follow ? t(locale, "logs.follow") : t(locale, "inspector.refresh")
        ),
        filterInput,
        h(
          "button",
          {
            type: "button",
            className: this.wrapLines ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
            attrs: { "aria-pressed": String(this.wrapLines) },
            onClick: () => {
              this.wrapLines = !this.wrapLines;
              this.render();
            }
          },
          createIcon("wrap", "", 12),
          t(locale, "inspector.wrap")
        ),
        h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            disabled: this.lines.length === 0,
            onClick: () => {
              const text = this.getFilteredLines().join("\n");
              const ok = copyTextSync(text);
              this.toasts.show({
                message: ok ? t(locale, "toast.copied", `${this.selectedPodName}/${this.selectedContainer} logs`) : t(locale, "toast.copyFailed"),
                tone: ok ? "success" : "warning"
              });
            }
          },
          createIcon("copy", "", 12),
          t(locale, "inspector.copy")
        ),
        this.bridge.canSaveAs() ? h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            disabled: this.lines.length === 0,
            onClick: () => {
              const fileName = `${this.selectedPodName || "pod"}-${this.selectedContainer || "container"}.log`;
              void this.bridge.saveAs({
                suggestedName: fileName,
                mimeType: "text/plain",
                data: this.getFilteredLines().join("\n")
              }).then((saved) => {
                if (saved) {
                  this.toasts.show({ message: t(locale, "inspector.exported", fileName), tone: "success" });
                }
              });
            }
          },
          createIcon("download", "", 12),
          t(locale, "inspector.export")
        ) : null,
        h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            disabled: this.lines.length === 0,
            onClick: () => {
              this.lines = [];
              this.renderLinesOnly();
            }
          },
          t(locale, "logs.clear")
        ),
        statusBadge
      );
      this.element.appendChild(controlsBar);
      this.element.appendChild(actionsBar);
      if (this.errorMessage) {
        this.element.appendChild(
          createErrorState({
            title: t(locale, "action.logs"),
            description: this.errorMessage,
            actionLabel: t(locale, "app.retry"),
            onAction: () => {
              void this.startSession();
            }
          })
        );
        return;
      }
      if (!this.loading && this.pods.length === 0) {
        this.element.appendChild(
          createEmptyState({
            icon: "logs",
            title: t(locale, "logs.noTargets")
          })
        );
        return;
      }
      this.outputEl = h("div", {
        className: this.wrapLines ? "k8s-log-output k8s-code-pane is-wrap" : "k8s-log-output k8s-code-pane",
        dir: "ltr"
      });
      this.element.appendChild(this.outputEl);
      this.renderLinesOnly();
    }
    renderLinesOnly() {
      if (!this.outputEl) return;
      clear(this.outputEl);
      const visible = this.getFilteredLines();
      const frag = document.createDocumentFragment();
      for (let i = 0; i < visible.length; i += 1) {
        const row = document.createElement("div");
        row.className = "k8s-log-line";
        row.textContent = visible[i] ?? "";
        frag.appendChild(row);
      }
      this.outputEl.appendChild(frag);
      this.outputEl.scrollTop = this.outputEl.scrollHeight;
    }
  };

  // src/panel/views/inspector-renderers.ts
  function renderGetTabView(params) {
    const { locale, hasNode, loading, error, summary, onRefresh } = params;
    const body = h(
      "div",
      { className: "k8s-inspector-body" },
      h(
        "div",
        { className: "k8s-inspector-toolbar" },
        h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            disabled: !hasNode || loading,
            onClick: onRefresh
          },
          createIcon("refresh", "", 12),
          t(locale, "inspector.refresh")
        ),
        summary?.subtitle ? h("span", { className: "k8s-muted-text" }, summary.subtitle) : null
      )
    );
    if (error) {
      body.appendChild(
        createErrorState({
          title: t(locale, "action.get"),
          description: error,
          actionLabel: t(locale, "app.retry"),
          onAction: onRefresh
        })
      );
      return body;
    }
    if (loading) {
      body.appendChild(h("div", { className: "k8s-muted-text" }, t(locale, "info.loading")));
      return body;
    }
    if (summary) {
      if (summary.warning) {
        body.appendChild(h("div", { className: "k8s-notice k8s-notice-warning" }, summary.warning));
      }
      const table = new Table({
        ariaLabel: summary.title,
        emptyLabel: t(locale, "tree.noItems"),
        getRowId: (row) => row.id,
        columns: summary.columns.map((col) => ({
          key: col.key,
          label: col.label,
          mono: col.mono,
          align: col.align,
          sortable: true,
          getValue: (row) => row.cells[col.key] ?? "-"
        }))
      });
      table.setRows(summary.rows);
      body.appendChild(table.element);
    }
    return body;
  }
  function renderDescribeTabView(params) {
    const { locale, hasNode, loading, error, useKubectl, doc, onRefresh, onToggleKubectl } = params;
    const kubectlCheckbox = h("input", {
      type: "checkbox",
      onChange: (ev) => onToggleKubectl(ev.target.checked)
    });
    kubectlCheckbox.checked = useKubectl;
    const toolbar = h(
      "div",
      { className: "k8s-inspector-toolbar" },
      h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-xs",
          disabled: !hasNode || loading,
          onClick: onRefresh
        },
        createIcon("refresh", "", 12),
        t(locale, "action.describeRefresh")
      ),
      h("label", { className: "k8s-checkbox-label" }, kubectlCheckbox, h("span", null, t(locale, "describe.useKubectl"))),
      doc ? h(
        "span",
        { className: "k8s-badge" },
        doc.source === "kubectl" ? t(locale, "describe.sourceKubectl") : t(locale, "describe.sourceApi")
      ) : null
    );
    const body = h("div", { className: "k8s-inspector-body" }, toolbar);
    if (error) {
      body.appendChild(
        createErrorState({
          title: t(locale, "action.describe"),
          description: error,
          actionLabel: t(locale, "app.retry"),
          onAction: onRefresh
        })
      );
      return body;
    }
    if (loading) {
      body.appendChild(h("div", { className: "k8s-muted-text" }, t(locale, "info.loading")));
      return body;
    }
    if (doc) {
      for (const section of doc.sections) {
        const secEl = h(
          "section",
          { className: "k8s-describe-section" },
          h("h3", { className: "k8s-section-title" }, section.title)
        );
        if (section.fields && section.fields.length > 0) {
          secEl.appendChild(
            h(
              "dl",
              { className: "k8s-info-grid" },
              ...section.fields.flatMap((f) => [
                h("dt", { className: "k8s-info-key" }, f.label),
                h("dd", { className: f.mono ? "k8s-info-val k8s-mono" : "k8s-info-val" }, f.value)
              ])
            )
          );
        }
        if (section.table) {
          const tbl = new Table({
            ariaLabel: section.title,
            getRowId: (r) => r.id,
            columns: section.table.columns.map((col) => ({
              key: col.key,
              label: col.label,
              mono: col.mono,
              align: col.align,
              getValue: (r) => r.cells[col.key] ?? "-"
            }))
          });
          tbl.setRows(section.table.rows);
          secEl.appendChild(tbl.element);
        }
        if (section.text) {
          secEl.appendChild(h("pre", { className: "k8s-code-pane k8s-raw-pre", dir: "ltr" }, section.text));
        }
        body.appendChild(secEl);
      }
    }
    return body;
  }
  function renderKeyTabView(params) {
    const { locale, loading, error, data, revealed, toasts, onToggleReveal, onRefresh } = params;
    const body = h("div", { className: "k8s-inspector-body" });
    if (error) {
      body.appendChild(
        createErrorState({
          title: t(locale, "action.loadConfigKey"),
          description: error,
          actionLabel: t(locale, "app.retry"),
          onAction: onRefresh
        })
      );
      return body;
    }
    if (loading) {
      body.appendChild(h("div", { className: "k8s-muted-text" }, t(locale, "info.loading")));
      return body;
    }
    if (!data) return body;
    const stateLabels = {
      value: { label: t(locale, "key.stateValue"), cls: "k8s-badge k8s-badge-ready" },
      empty: { label: t(locale, "key.stateEmpty"), cls: "k8s-badge" },
      absent: { label: t(locale, "key.stateAbsent"), cls: "k8s-badge k8s-badge-warning" },
      binary: { label: t(locale, "key.stateBinary"), cls: "k8s-badge k8s-badge-progressing" },
      decode_error: { label: t(locale, "key.stateDecodeError"), cls: "k8s-badge k8s-badge-error" }
    };
    const badgeCfg = stateLabels[data.state];
    const hasValue = data.state === "value" && typeof data.value === "string";
    const toolbar = h(
      "div",
      { className: "k8s-inspector-toolbar" },
      h("span", { className: "k8s-mono" }, `${data.kind}/${data.name} \xB7 ${data.key}`),
      h("span", { className: badgeCfg.cls, dataset: { keyState: data.state } }, badgeCfg.label),
      h("span", { className: "k8s-muted-text k8s-mono" }, t(locale, "key.bytes", data.byteLength)),
      hasValue && data.isSecret ? h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-xs",
          dataset: { role: "toggle-reveal" },
          onClick: onToggleReveal
        },
        createIcon(revealed ? "lock" : "unlock", "", 12),
        revealed ? t(locale, "key.mask") : t(locale, "key.reveal")
      ) : null,
      hasValue ? h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-xs",
          onClick: () => {
            const ok = copyTextSync(data.value ?? "");
            toasts.show({
              message: ok ? t(locale, "toast.copied", data.key) : t(locale, "toast.copyFailed"),
              tone: ok ? "success" : "warning"
            });
          }
        },
        createIcon("copy", "", 12),
        t(locale, "key.copyValue")
      ) : null,
      h(
        "button",
        { type: "button", className: "k8s-btn k8s-btn-xs", onClick: onRefresh },
        createIcon("refresh", "", 12),
        t(locale, "inspector.refresh")
      )
    );
    body.appendChild(toolbar);
    if (hasValue) {
      const masked = data.isSecret && !revealed;
      if (masked) {
        body.appendChild(h("div", { className: "k8s-muted-text" }, t(locale, "key.maskedHint")));
      }
      body.appendChild(
        h(
          "pre",
          {
            className: "k8s-code-pane k8s-key-value-box",
            dir: "ltr",
            dataset: { masked: String(masked) }
          },
          masked ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" : data.value ?? ""
        )
      );
    } else if (data.message) {
      body.appendChild(h("div", { className: "k8s-notice" }, data.message));
    }
    return body;
  }
  function renderExplainTabView(params) {
    const {
      locale,
      hasContext,
      fieldPath,
      useKubectl,
      loading,
      error,
      result,
      onFieldPathChange,
      onToggleKubectl,
      onRun
    } = params;
    const pathInput = h("input", {
      type: "text",
      className: "k8s-input k8s-explain-input k8s-mono",
      value: fieldPath,
      placeholder: t(locale, "explain.placeholder"),
      attrs: { "aria-label": t(locale, "explain.placeholder") },
      onInput: (ev) => onFieldPathChange(ev.target.value),
      onKeyDown: (ev) => {
        if (ev.key === "Enter" && hasContext) {
          ev.preventDefault();
          onRun(ev.target.value);
        }
      }
    });
    const kubectlBox = h("input", {
      type: "checkbox",
      onChange: (ev) => onToggleKubectl(ev.target.checked)
    });
    kubectlBox.checked = useKubectl;
    const toolbar = h(
      "div",
      { className: "k8s-inspector-toolbar" },
      pathInput,
      h("label", { className: "k8s-checkbox-label" }, kubectlBox, h("span", null, t(locale, "describe.useKubectl"))),
      h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-xs k8s-btn-primary",
          disabled: !hasContext || loading,
          onClick: () => onRun(pathInput.value)
        },
        createIcon("book", "", 12),
        t(locale, "explain.run")
      )
    );
    const body = h("div", { className: "k8s-inspector-body" }, toolbar);
    if (error) {
      body.appendChild(createErrorState({ title: t(locale, "action.explain"), description: error }));
      return body;
    }
    if (loading) {
      body.appendChild(h("div", { className: "k8s-muted-text" }, t(locale, "info.loading")));
      return body;
    }
    if (result) {
      body.appendChild(
        h(
          "div",
          { className: "k8s-explain-summary" },
          h(
            "div",
            { className: "k8s-explain-meta" },
            h("strong", { className: "k8s-mono" }, result.fieldPath),
            result.kind ? h("span", { className: "k8s-badge" }, result.kind) : null,
            result.version ? h("span", { className: "k8s-badge k8s-mono" }, result.version) : null,
            result.type ? h("span", { className: "k8s-badge k8s-mono" }, result.type) : null
          ),
          result.rawText ? h("pre", { className: "k8s-code-pane k8s-raw-pre", dir: "ltr" }, result.rawText) : h("p", { className: "k8s-explain-desc" }, result.description)
        )
      );
      if (result.fields.length > 0) {
        const tbl = new Table({
          ariaLabel: result.fieldPath,
          emptyLabel: t(locale, "explain.noFields"),
          getRowId: (f) => f.name,
          onRowSelect: (f) => onRun(`${result.fieldPath}.${f.name}`),
          columns: [
            {
              key: "name",
              label: "Field",
              mono: true,
              sortable: true,
              getValue: (f) => f.name,
              renderCell: (f) => h(
                "span",
                null,
                h("span", { className: "k8s-mono" }, f.name),
                f.required ? h("span", { className: "k8s-badge k8s-badge-warning" }, t(locale, "explain.required")) : null
              )
            },
            { key: "type", label: "Type", mono: true, getValue: (f) => f.type },
            { key: "description", label: "Description", getValue: (f) => f.description || "-" }
          ]
        });
        tbl.setRows(result.fields);
        body.appendChild(tbl.element);
      }
    }
    return body;
  }
  function renderClusterInfoTabView(params) {
    const { locale, hasContext, loading, error, info, onRefresh } = params;
    const body = h(
      "div",
      { className: "k8s-inspector-body" },
      h(
        "div",
        { className: "k8s-inspector-toolbar" },
        h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            disabled: !hasContext || loading,
            onClick: onRefresh
          },
          createIcon("refresh", "", 12),
          t(locale, "inspector.refresh")
        )
      )
    );
    if (error) {
      body.appendChild(createErrorState({ title: t(locale, "action.clusterInfo"), description: error }));
      return body;
    }
    if (loading) {
      body.appendChild(h("div", { className: "k8s-muted-text" }, t(locale, "info.loading")));
      return body;
    }
    if (info) {
      const fields = [
        [t(locale, "info.fieldContext"), info.context, true],
        ...info.clusterName ? [[t(locale, "info.fieldCluster"), info.clusterName, true]] : [],
        [t(locale, "clusterInfo.server"), info.serverUrl || "-", true],
        [t(locale, "clusterInfo.version"), info.gitVersion ?? "-", true],
        [t(locale, "clusterInfo.platform"), info.platform ?? "-", true],
        [t(locale, "clusterInfo.goVersion"), info.goVersion ?? "-", true],
        [t(locale, "clusterInfo.coreVersions"), info.coreApiVersions.join(", ") || "-", true],
        [t(locale, "clusterInfo.apiGroups"), String(info.apiGroupsCount), true]
      ];
      body.appendChild(
        h(
          "dl",
          { className: "k8s-info-grid" },
          ...fields.flatMap(([k, v, mono]) => [
            h("dt", { className: "k8s-info-key" }, k),
            h("dd", { className: mono ? "k8s-info-val k8s-mono" : "k8s-info-val" }, v)
          ])
        )
      );
      if (info.preferredApiGroups.length > 0) {
        body.appendChild(
          h(
            "div",
            { className: "k8s-api-groups-pills" },
            ...info.preferredApiGroups.map((g) => h("span", { className: "k8s-badge k8s-mono" }, g))
          )
        );
      }
    }
    return body;
  }

  // src/panel/ui/highlight.ts
  function makeToken(tokenClass, text) {
    const span = document.createElement("span");
    span.className = `k8s-tok-${tokenClass}`;
    span.textContent = text;
    return span;
  }
  function appendScalarValue(container, rawValue) {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      container.appendChild(document.createTextNode(rawValue));
      return;
    }
    const leadingMatch = /^(\s*)(.*)$/.exec(rawValue);
    const leading = leadingMatch?.[1] ?? "";
    const body = leadingMatch?.[2] ?? rawValue;
    if (leading) {
      container.appendChild(document.createTextNode(leading));
    }
    if (!body.startsWith('"') && !body.startsWith("'")) {
      const commentIdx = body.indexOf(" #");
      if (commentIdx >= 0) {
        const valPart = body.slice(0, commentIdx);
        const commentPart = body.slice(commentIdx);
        appendScalarValue(container, valPart);
        container.appendChild(makeToken("comment", commentPart));
        return;
      }
    }
    if (body.startsWith('"') && body.endsWith('"') || body.startsWith("'") && body.endsWith("'")) {
      container.appendChild(makeToken("str", body));
    } else if (/^(?:true|false)$/i.test(body)) {
      container.appendChild(makeToken("bool", body));
    } else if (/^(?:null|~)$/i.test(body)) {
      container.appendChild(makeToken("null", body));
    } else if (/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(body)) {
      container.appendChild(makeToken("num", body));
    } else if (body === "|" || body === ">" || body === "|-" || body === ">-" || body === "{}" || body === "[]") {
      container.appendChild(makeToken("punct", body));
    } else {
      container.appendChild(makeToken("str", body));
    }
  }
  function renderYamlLine(line) {
    const frag = document.createDocumentFragment();
    if (/^\s*#/.test(line)) {
      frag.appendChild(makeToken("comment", line));
      return frag;
    }
    if (/^\s*(?:---|\.\.\.)\s*$/.test(line)) {
      frag.appendChild(makeToken("punct", line));
      return frag;
    }
    const keyValMatch = /^(\s*(?:-\s+)?)([A-Za-z0-9_./@*-]+|"[^"]+"|'[^']+')(:)(.*)$/.exec(line);
    if (keyValMatch) {
      const prefix = keyValMatch[1] ?? "";
      const keyText = keyValMatch[2] ?? "";
      const colon = keyValMatch[3] ?? ":";
      const rest = keyValMatch[4] ?? "";
      if (prefix) {
        const dashIdx = prefix.indexOf("-");
        if (dashIdx >= 0) {
          if (dashIdx > 0) frag.appendChild(document.createTextNode(prefix.slice(0, dashIdx)));
          frag.appendChild(makeToken("punct", "-"));
          frag.appendChild(document.createTextNode(prefix.slice(dashIdx + 1)));
        } else {
          frag.appendChild(document.createTextNode(prefix));
        }
      }
      frag.appendChild(makeToken("key", keyText));
      frag.appendChild(makeToken("punct", colon));
      if (rest) {
        appendScalarValue(frag, rest);
      }
      return frag;
    }
    const listItemMatch = /^(\s*)(-)(\s+)(.*)$/.exec(line);
    if (listItemMatch) {
      if (listItemMatch[1]) frag.appendChild(document.createTextNode(listItemMatch[1]));
      frag.appendChild(makeToken("punct", listItemMatch[2] ?? "-"));
      frag.appendChild(document.createTextNode(listItemMatch[3] ?? " "));
      appendScalarValue(frag, listItemMatch[4] ?? "");
      return frag;
    }
    appendScalarValue(frag, line);
    return frag;
  }
  var JSON_TOKEN_RE = /("(?:\\.|[^"\\])*")(\s*:)?|(\b(?:true|false)\b)|(\bnull\b)|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([{}[\],:])/g;
  function renderJsonLine(line) {
    const frag = document.createDocumentFragment();
    let lastIndex = 0;
    JSON_TOKEN_RE.lastIndex = 0;
    let match;
    while ((match = JSON_TOKEN_RE.exec(line)) !== null) {
      if (match.index > lastIndex) {
        frag.appendChild(document.createTextNode(line.slice(lastIndex, match.index)));
      }
      if (match[1] !== void 0) {
        if (match[2] !== void 0) {
          frag.appendChild(makeToken("key", match[1]));
          const wsColon = match[2];
          const colonIdx = wsColon.indexOf(":");
          if (colonIdx > 0) {
            frag.appendChild(document.createTextNode(wsColon.slice(0, colonIdx)));
          }
          frag.appendChild(makeToken("punct", ":"));
        } else {
          frag.appendChild(makeToken("str", match[1]));
        }
      } else if (match[3] !== void 0) {
        frag.appendChild(makeToken("bool", match[3]));
      } else if (match[4] !== void 0) {
        frag.appendChild(makeToken("null", match[4]));
      } else if (match[5] !== void 0) {
        frag.appendChild(makeToken("num", match[5]));
      } else if (match[6] !== void 0) {
        frag.appendChild(makeToken("punct", match[6]));
      }
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < line.length) {
      frag.appendChild(document.createTextNode(line.slice(lastIndex)));
    }
    return frag;
  }
  function renderHighlightedCode(options) {
    const { code, format, wrap = false, showLineNumbers = true } = options;
    const lines = code === "" ? [""] : code.split("\n");
    const container = h("div", {
      className: wrap ? "k8s-code-viewer k8s-code-pane is-wrap" : "k8s-code-viewer k8s-code-pane",
      dir: "ltr",
      dataset: { format }
    });
    const frag = document.createDocumentFragment();
    for (let i = 0; i < lines.length; i += 1) {
      const lineText = lines[i] ?? "";
      const row = document.createElement("div");
      row.className = "k8s-code-line";
      if (showLineNumbers) {
        const ln = document.createElement("span");
        ln.className = "k8s-code-ln";
        ln.textContent = String(i + 1);
        row.appendChild(ln);
      }
      const codeCell = document.createElement("span");
      codeCell.className = "k8s-code-text";
      if (lineText.length === 0) {
        codeCell.textContent = " ";
      } else {
        codeCell.appendChild(format === "json" ? renderJsonLine(lineText) : renderYamlLine(lineText));
      }
      row.appendChild(codeCell);
      frag.appendChild(row);
    }
    container.appendChild(frag);
    return container;
  }

  // src/panel/views/manifest-editor.ts
  var textEncoder = new TextEncoder();
  var INLINE_YAML_THRESHOLD_BYTES = 48 * 1024;
  var UPLOAD_CHUNK_TARGET_BYTES = 44 * 1024;
  var uploadCounter = 0;
  function sliceUtf8Chunks(text, maxBytes = UPLOAD_CHUNK_TARGET_BYTES) {
    if (textEncoder.encode(text).byteLength <= maxBytes) {
      return [text];
    }
    const chunks = [];
    let start = 0;
    const len = text.length;
    while (start < len) {
      let end = Math.min(len, start + maxBytes);
      if (end < len) {
        const code = text.charCodeAt(end - 1);
        if (code >= 55296 && code <= 56319) {
          end -= 1;
        }
      }
      let slice = text.slice(start, end);
      while (textEncoder.encode(slice).byteLength > maxBytes && end > start + 1) {
        end = start + Math.max(1, Math.floor((end - start) * 0.8));
        const code = text.charCodeAt(end - 1);
        if (code >= 55296 && code <= 56319 && end > start + 1) {
          end -= 1;
        }
        slice = text.slice(start, end);
      }
      chunks.push(slice);
      start = end;
    }
    return chunks;
  }
  async function stagePayloadIfLarge(bridge, text) {
    const byteLength = textEncoder.encode(text).byteLength;
    if (byteLength <= INLINE_YAML_THRESHOLD_BYTES) {
      return { ok: true, yaml: text };
    }
    uploadCounter += 1;
    const uploadId = `up-${Date.now().toString(36)}-${uploadCounter}`;
    const chunks = sliceUtf8Chunks(text, UPLOAD_CHUNK_TARGET_BYTES);
    for (let i = 0; i < chunks.length; i += 1) {
      const res = await bridge.op(
        {
          op: "mutations.uploadChunk",
          params: {
            uploadId,
            chunkIndex: i,
            totalChunks: chunks.length,
            chunk: chunks[i]
          }
        },
        { scope: `upload:${uploadId}:${i}` }
      );
      if (res.stale) {
        return { ok: false, message: "Upload superseded by a newer request." };
      }
      if (!res.response.ok) {
        return { ok: false, message: res.response.error.message };
      }
    }
    return { ok: true, uploadId };
  }
  function getLiveDocumentText(doc, format) {
    if (!doc) return "";
    return format === "json" ? doc.json || doc.content : doc.yaml || doc.content;
  }
  function renderManifestEditorTab(ctx) {
    const { locale, node, doc, format } = ctx;
    const liveCode = getLiveDocumentText(doc, format);
    const currentDraft = ctx.draftText ?? liveCode;
    const isDirty = ctx.draftText !== null && ctx.draftText !== liveCode;
    const hasSavedDraft = ctx.draftSavedText !== null && ctx.draftSavedText !== liveCode;
    const saveDraftBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-xs",
        dataset: { action: "save-draft" },
        disabled: !doc || !isDirty,
        onClick: () => ctx.onSaveDraft()
      },
      t(locale, "editor.saveDraft")
    );
    const discardDraftBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-xs",
        dataset: { action: "discard-draft" },
        hidden: !(isDirty || hasSavedDraft),
        onClick: () => ctx.onDiscardDraft()
      },
      t(locale, "editor.discardDraft")
    );
    const applyBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-xs k8s-btn-primary",
        dataset: { action: "apply-manifest" },
        disabled: ctx.readOnlyMode || !doc || !isDirty || ctx.applying,
        title: ctx.readOnlyMode ? t(locale, "editor.readOnlyNotice") : t(locale, "editor.apply"),
        onClick: () => ctx.onApply()
      },
      createIcon("check", "", 12),
      t(locale, "editor.apply")
    );
    const draftBadgeEl = h("span", { className: "k8s-badge", hidden: true });
    const syncDraftControls = (nextText) => {
      const dirtyNow = nextText !== liveCode;
      const savedNow = ctx.draftSavedText !== null && ctx.draftSavedText !== liveCode;
      const unsavedNow = dirtyNow && nextText !== ctx.draftSavedText;
      saveDraftBtn.disabled = !doc || !dirtyNow;
      applyBtn.disabled = ctx.readOnlyMode || !doc || !dirtyNow || ctx.applying;
      discardDraftBtn.hidden = !(dirtyNow || savedNow);
      if (unsavedNow) {
        draftBadgeEl.hidden = false;
        draftBadgeEl.className = "k8s-badge k8s-badge-warning";
        draftBadgeEl.dataset.draftBadge = "dirty";
        draftBadgeEl.textContent = t(locale, "editor.dirtyBadge");
      } else if (savedNow) {
        draftBadgeEl.hidden = false;
        draftBadgeEl.className = "k8s-badge k8s-badge-progressing";
        draftBadgeEl.dataset.draftBadge = "saved";
        draftBadgeEl.textContent = t(locale, "editor.savedDraftBadge");
      } else {
        draftBadgeEl.hidden = true;
        delete draftBadgeEl.dataset.draftBadge;
        draftBadgeEl.textContent = "";
      }
    };
    syncDraftControls(currentDraft);
    const toolbar = h(
      "div",
      { className: "k8s-inspector-toolbar" },
      // Format switcher
      h(
        "div",
        { className: "k8s-btn-group", role: "group" },
        h(
          "button",
          {
            type: "button",
            className: format === "yaml" ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
            attrs: { "aria-pressed": String(format === "yaml") },
            onClick: () => ctx.onFormatChange("yaml")
          },
          t(locale, "inspector.formatYaml")
        ),
        h(
          "button",
          {
            type: "button",
            className: format === "json" ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
            attrs: { "aria-pressed": String(format === "json") },
            onClick: () => ctx.onFormatChange("json")
          },
          t(locale, "inspector.formatJson")
        )
      ),
      // Live / Edit Draft / Diff mode switcher
      h(
        "div",
        { className: "k8s-btn-group", role: "group" },
        h(
          "button",
          {
            type: "button",
            className: ctx.viewMode === "live" ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
            dataset: { manifestMode: "live" },
            attrs: { "aria-pressed": String(ctx.viewMode === "live") },
            onClick: () => ctx.onViewModeChange("live")
          },
          t(locale, "editor.modeLive")
        ),
        h(
          "button",
          {
            type: "button",
            className: ctx.viewMode === "draft" ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
            dataset: { manifestMode: "draft" },
            disabled: !doc,
            attrs: { "aria-pressed": String(ctx.viewMode === "draft") },
            onClick: () => ctx.onViewModeChange("draft")
          },
          createIcon("edit", "", 12),
          t(locale, "editor.modeDraft")
        ),
        h(
          "button",
          {
            type: "button",
            className: ctx.viewMode === "diff" ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
            dataset: { manifestMode: "diff" },
            disabled: !doc,
            attrs: { "aria-pressed": String(ctx.viewMode === "diff") },
            onClick: () => ctx.onViewModeChange("diff")
          },
          createIcon("diff", "", 12),
          t(locale, "editor.modeDiff")
        )
      ),
      // Save Draft (explicitly distinct from Apply!)
      saveDraftBtn,
      discardDraftBtn,
      // Patch mode selector
      h(
        "select",
        {
          className: "k8s-select k8s-select-xs",
          attrs: { "aria-label": t(locale, "editor.patchMode") },
          disabled: ctx.readOnlyMode || !doc,
          onChange: (event) => {
            const val = event.target.value;
            ctx.onPatchModeChange(val);
          }
        },
        h("option", { value: "merge", selected: ctx.patchMode === "merge" }, t(locale, "editor.patchMerge")),
        h("option", { value: "strategic", selected: ctx.patchMode === "strategic" }, t(locale, "editor.patchStrategic")),
        h("option", { value: "server-side", selected: ctx.patchMode === "server-side" }, t(locale, "editor.patchServerSide"))
      ),
      // Apply button (write-gated)
      applyBtn,
      // Refresh (UID-pinned)
      h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-xs",
          disabled: !node || ctx.loading,
          onClick: () => ctx.onRefresh(true)
        },
        createIcon("refresh", "", 12),
        t(locale, "inspector.refresh")
      ),
      // Wrap
      h(
        "button",
        {
          type: "button",
          className: ctx.wrap ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
          attrs: { "aria-pressed": String(ctx.wrap) },
          onClick: () => ctx.onToggleWrap()
        },
        createIcon("wrap", "", 12),
        t(locale, "inspector.wrap")
      ),
      // Copy
      h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-xs",
          disabled: !liveCode,
          onClick: () => {
            const toCopy = ctx.viewMode === "draft" ? currentDraft : liveCode;
            const ok = copyTextSync(toCopy);
            ctx.toasts.show({
              message: ok ? t(locale, "toast.copied", `${doc?.name ?? "manifest"}.${format}`) : t(locale, "toast.copyFailed"),
              tone: ok ? "success" : "warning"
            });
          }
        },
        createIcon("copy", "", 12),
        t(locale, "inspector.copy")
      ),
      // Export (Save As...)
      ctx.bridge.canSaveAs() ? h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-xs",
          disabled: !liveCode,
          onClick: () => {
            const ext = format === "json" ? "json" : "yaml";
            const suggestedName = `${doc?.name ?? "resource"}.${ext}`;
            const exportContent = ctx.viewMode === "draft" ? currentDraft : liveCode;
            void ctx.bridge.saveAs({
              suggestedName,
              mimeType: ext === "json" ? "application/json" : "application/yaml",
              data: exportContent
            }).then((ok) => {
              if (ok) {
                ctx.toasts.show({
                  message: t(locale, "inspector.exported", suggestedName),
                  tone: "success"
                });
              }
            });
          }
        },
        createIcon("download", "", 12),
        t(locale, "inspector.export")
      ) : null,
      // Draft / RV badges (updated reactively in-place while typing)
      draftBadgeEl,
      doc?.uid ? h("span", { className: "k8s-badge k8s-mono" }, `rv:${doc.resourceVersion ?? "-"}`) : null
    );
    const body = h("div", { className: "k8s-inspector-body" }, toolbar);
    if (ctx.readOnlyMode && ctx.viewMode !== "live") {
      body.appendChild(
        h("div", { className: "k8s-notice k8s-notice-warning" }, t(locale, "editor.readOnlyNotice"))
      );
    }
    if (ctx.error) {
      const isReplaced = ctx.error.code === "RESOURCE_CHANGED";
      body.appendChild(
        createErrorState({
          title: isReplaced ? t(locale, "inspector.resourceChanged") : t(locale, "action.load"),
          description: ctx.error.message,
          actionLabel: t(locale, "app.retry"),
          onAction: () => ctx.onRefresh(false)
        })
      );
      return body;
    }
    if (ctx.loading) {
      body.appendChild(h("div", { className: "k8s-muted-text" }, t(locale, "info.loading")));
      return body;
    }
    if (doc?.maskedSecret) {
      body.appendChild(
        h(
          "div",
          { className: "k8s-notice k8s-notice-warning" },
          ctx.viewMode === "live" ? t(locale, "inspector.secretMaskedNotice") : t(locale, "editor.secretMaskedEditNotice")
        )
      );
    }
    if (doc?.truncated && doc.warning) {
      body.appendChild(h("div", { className: "k8s-notice k8s-notice-warning" }, doc.warning));
    }
    if (ctx.viewMode === "diff" && doc) {
      if (!isDirty) {
        body.appendChild(h("div", { className: "k8s-notice" }, t(locale, "editor.noChanges")));
      }
      const diffView = new DiffView({
        before: liveCode,
        after: currentDraft,
        beforeLabel: t(locale, "editor.modeLive"),
        afterLabel: t(locale, "editor.modeDraft"),
        mode: ctx.containerWidthPx >= 960 ? "side-by-side" : "unified"
      });
      body.appendChild(diffView.element);
      return body;
    }
    if (ctx.viewMode === "draft" && doc) {
      const textarea = h("textarea", {
        className: ctx.wrap ? "k8s-editor-textarea k8s-code-pane is-wrap" : "k8s-editor-textarea k8s-code-pane",
        value: currentDraft,
        rows: 22,
        dir: "ltr",
        attrs: {
          "aria-label": t(locale, "editor.modeDraft"),
          spellcheck: "false"
        },
        onInput: (event) => {
          const nextText = event.target.value;
          ctx.onDraftInput(nextText);
          syncDraftControls(nextText);
        }
      });
      body.appendChild(textarea);
      return body;
    }
    if (liveCode) {
      body.appendChild(
        renderHighlightedCode({
          code: liveCode,
          format,
          wrap: ctx.wrap,
          showLineNumbers: true
        })
      );
    }
    return body;
  }
  function openCreateResourceDialog(opts) {
    const { locale, context, namespace } = opts;
    const template = [
      "apiVersion: v1",
      "kind: ConfigMap",
      "metadata:",
      "  name: example-config",
      `  namespace: ${namespace ?? "default"}`,
      "data:",
      "  key: value",
      ""
    ].join("\n");
    const errorEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
    const textarea = h("textarea", {
      className: "k8s-editor-textarea k8s-code-pane",
      value: template,
      rows: 14,
      dir: "ltr",
      attrs: { "aria-label": t(locale, "editor.createTitle"), spellcheck: "false" },
      onInput: () => {
        errorEl.hidden = true;
      }
    });
    const submitBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-primary",
        disabled: opts.readOnlyMode,
        onClick: () => {
          void (async () => {
            const text = textarea.value.trim();
            if (!text) {
              errorEl.textContent = "Manifest YAML is required.";
              errorEl.hidden = false;
              return;
            }
            submitBtn.disabled = true;
            const staged = await stagePayloadIfLarge(opts.bridge, text);
            if (!staged.ok) {
              submitBtn.disabled = opts.readOnlyMode;
              errorEl.textContent = staged.message;
              errorEl.hidden = false;
              return;
            }
            const res = await opts.bridge.op({
              op: "mutations.create",
              context,
              namespace,
              params: {
                context,
                namespace,
                yaml: staged.yaml,
                uploadId: staged.uploadId,
                confirmed: true
              }
            });
            submitBtn.disabled = opts.readOnlyMode;
            if (res.stale) return;
            if (!res.response.ok) {
              errorEl.textContent = res.response.error.message;
              errorEl.hidden = false;
              return;
            }
            opts.toasts.show({ message: res.response.data.message, tone: "success" });
            modal.close();
            opts.onSuccess?.(res.response.data);
          })();
        }
      },
      t(locale, "editor.createSubmit")
    );
    const bodyNodes = [
      h("p", { className: "k8s-modal-message" }, t(locale, "editor.createDesc", context)),
      ...opts.readOnlyMode ? [h("div", { className: "k8s-notice k8s-notice-warning" }, t(locale, "editor.readOnlyNotice"))] : [],
      textarea,
      errorEl
    ];
    const modal = new Modal({
      title: t(locale, "editor.createTitle"),
      width: "lg",
      body: bodyNodes,
      footer: [
        h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.cancel")),
        submitBtn
      ]
    });
    modal.open();
    return modal;
  }
  function openMultiDocDialog(opts) {
    const { locale, context } = opts;
    let operation = opts.initialOperation ?? "apply";
    let sourceMode = "yaml";
    let deleteNow = false;
    let lastPreview = null;
    let stagedUploadId;
    const errorEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
    const previewHost = h("div", { className: "k8s-multidoc-preview" });
    const resultsHost = h("div", { className: "k8s-multidoc-results" });
    const yamlTextarea = h("textarea", {
      className: "k8s-editor-textarea k8s-code-pane",
      rows: 10,
      dir: "ltr",
      placeholder: t(locale, "multidoc.yamlPlaceholder"),
      attrs: { "aria-label": t(locale, "multidoc.sourceYaml"), spellcheck: "false" },
      onInput: () => {
        lastPreview = null;
        stagedUploadId = void 0;
        executeBtn.disabled = true;
        errorEl.hidden = true;
      }
    });
    const pathInput = h("input", {
      type: "text",
      className: "k8s-input k8s-mono",
      placeholder: t(locale, "multidoc.pathPlaceholder"),
      hidden: true,
      attrs: { "aria-label": t(locale, "multidoc.sourcePath") },
      onInput: () => {
        lastPreview = null;
        executeBtn.disabled = true;
        errorEl.hidden = true;
      }
    });
    const deleteNowCheckbox = h("input", {
      type: "checkbox",
      onChange: (event) => {
        deleteNow = event.target.checked;
      }
    });
    const deleteNowWrap = h(
      "label",
      { className: "k8s-checkbox-row", hidden: operation !== "delete" },
      deleteNowCheckbox,
      h("span", null, t(locale, "multidoc.deleteNow"))
    );
    const opSelect = h(
      "select",
      {
        className: "k8s-select",
        attrs: { "aria-label": t(locale, "multidoc.title") },
        onChange: (event) => {
          operation = event.target.value;
          deleteNowWrap.hidden = operation !== "delete";
        }
      },
      h("option", { value: "apply", selected: operation === "apply" }, t(locale, "multidoc.opApply")),
      h("option", { value: "create", selected: operation === "create" }, t(locale, "multidoc.opCreate")),
      h("option", { value: "delete", selected: operation === "delete" }, t(locale, "multidoc.opDelete"))
    );
    const srcYamlBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-xs is-active",
        onClick: () => {
          sourceMode = "yaml";
          srcYamlBtn.classList.add("is-active");
          srcFileBtn.classList.remove("is-active");
          yamlTextarea.hidden = false;
          pathInput.hidden = true;
          lastPreview = null;
          executeBtn.disabled = true;
        }
      },
      t(locale, "multidoc.sourceYaml")
    );
    const srcFileBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-xs",
        onClick: () => {
          sourceMode = "file";
          srcFileBtn.classList.add("is-active");
          srcYamlBtn.classList.remove("is-active");
          yamlTextarea.hidden = true;
          pathInput.hidden = false;
          lastPreview = null;
          executeBtn.disabled = true;
        }
      },
      t(locale, "multidoc.sourcePath")
    );
    const renderPreviewTable = (preview) => {
      clear(previewHost);
      previewHost.appendChild(
        h(
          "div",
          { className: "k8s-multidoc-summary" },
          t(locale, "multidoc.summary", preview.totalDocuments, preview.validCount, preview.invalidCount)
        )
      );
      const rows = preview.documents.map(
        (doc) => h(
          "tr",
          null,
          h("td", { className: "k8s-td k8s-mono" }, String(doc.index + 1)),
          h("td", { className: "k8s-td" }, doc.kind || "-"),
          h("td", { className: "k8s-td k8s-mono" }, doc.name || "-"),
          h("td", { className: "k8s-td k8s-mono" }, doc.namespace ?? (doc.namespaced ? "default" : "<cluster>")),
          h(
            "td",
            { className: doc.valid ? "k8s-td k8s-tone-ready" : "k8s-td k8s-tone-error" },
            doc.valid ? "OK" : doc.error ?? "Invalid"
          )
        )
      );
      previewHost.appendChild(
        h(
          "table",
          { className: "k8s-table" },
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", { className: "k8s-th" }, t(locale, "multidoc.colIndex")),
              h("th", { className: "k8s-th" }, t(locale, "multidoc.colKind")),
              h("th", { className: "k8s-th" }, t(locale, "multidoc.colName")),
              h("th", { className: "k8s-th" }, t(locale, "multidoc.colNamespace")),
              h("th", { className: "k8s-th" }, t(locale, "multidoc.colStatus"))
            )
          ),
          h("tbody", null, ...rows)
        )
      );
    };
    const renderResults = (result) => {
      clear(resultsHost);
      resultsHost.appendChild(
        h(
          "div",
          { className: "k8s-multidoc-summary" },
          t(locale, "multidoc.resultsSummary", result.succeeded, result.failed)
        )
      );
      for (const outcome of result.outcomes) {
        resultsHost.appendChild(
          h(
            "div",
            { className: outcome.ok ? "k8s-multidoc-outcome is-ok" : "k8s-multidoc-outcome is-err" },
            h("span", { className: "k8s-mono" }, `#${outcome.index + 1} ${outcome.kind}/${outcome.name}`),
            h("span", null, outcome.message)
          )
        );
      }
    };
    const previewBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn",
        onClick: () => {
          void (async () => {
            errorEl.hidden = true;
            clear(resultsHost);
            let payloadParams = { context };
            if (sourceMode === "file") {
              const fp = pathInput.value.trim();
              if (!fp) {
                errorEl.textContent = "Enter a local file path to preview.";
                errorEl.hidden = false;
                return;
              }
              payloadParams = { context, filePath: fp };
            } else {
              const text = yamlTextarea.value.trim();
              if (!text) {
                errorEl.textContent = "Paste multi-document YAML to preview.";
                errorEl.hidden = false;
                return;
              }
              const staged = await stagePayloadIfLarge(opts.bridge, text);
              if (!staged.ok) {
                errorEl.textContent = staged.message;
                errorEl.hidden = false;
                return;
              }
              stagedUploadId = staged.uploadId;
              payloadParams = { context, yaml: staged.yaml, uploadId: staged.uploadId };
            }
            const res = await opts.bridge.op({
              op: "mutations.previewMultiDoc",
              context,
              params: payloadParams
            });
            if (res.stale) return;
            if (!res.response.ok) {
              errorEl.textContent = res.response.error.message;
              errorEl.hidden = false;
              return;
            }
            lastPreview = res.response.data;
            renderPreviewTable(lastPreview);
            executeBtn.disabled = opts.readOnlyMode || lastPreview.validCount === 0;
          })();
        }
      },
      t(locale, "multidoc.preview")
    );
    const executeBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-primary",
        disabled: true,
        onClick: () => {
          void (async () => {
            if (!lastPreview) return;
            executeBtn.disabled = true;
            errorEl.hidden = true;
            const opName = operation === "apply" ? "mutations.applyMultiDoc" : operation === "create" ? "mutations.createMultiDoc" : "mutations.deleteMultiDoc";
            let params;
            if (sourceMode === "file") {
              params = { context, filePath: pathInput.value.trim(), deleteNow, confirmed: true };
            } else {
              let uploadIdToUse = stagedUploadId;
              stagedUploadId = void 0;
              if (uploadIdToUse) {
                params = { context, uploadId: uploadIdToUse, deleteNow, confirmed: true };
              } else {
                const staged = await stagePayloadIfLarge(opts.bridge, yamlTextarea.value);
                if (!staged.ok) {
                  errorEl.textContent = staged.message;
                  errorEl.hidden = false;
                  executeBtn.disabled = opts.readOnlyMode;
                  return;
                }
                params = {
                  context,
                  yaml: staged.yaml,
                  uploadId: staged.uploadId,
                  deleteNow,
                  confirmed: true
                };
              }
            }
            const res = await opts.bridge.op({
              op: opName,
              context,
              params
            });
            if (res.stale) return;
            if (!res.response.ok) {
              errorEl.textContent = res.response.error.message;
              errorEl.hidden = false;
              executeBtn.disabled = opts.readOnlyMode;
              return;
            }
            stagedUploadId = void 0;
            renderResults(res.response.data);
            opts.toasts.show({
              message: t(locale, "multidoc.resultsSummary", res.response.data.succeeded, res.response.data.failed),
              tone: res.response.data.failed > 0 ? "warning" : "success"
            });
            opts.onSuccess?.(res.response.data);
          })();
        }
      },
      t(locale, "multidoc.execute")
    );
    const modal = new Modal({
      title: t(locale, "multidoc.title"),
      width: "lg",
      body: [
        ...opts.readOnlyMode ? [h("div", { className: "k8s-notice k8s-notice-warning" }, t(locale, "editor.readOnlyNotice"))] : [],
        h(
          "div",
          { className: "k8s-form-row" },
          opSelect,
          h("div", { className: "k8s-btn-group", role: "group" }, srcYamlBtn, srcFileBtn)
        ),
        deleteNowWrap,
        yamlTextarea,
        pathInput,
        errorEl,
        previewHost,
        resultsHost
      ],
      footer: [
        h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.close")),
        previewBtn,
        executeBtn
      ]
    });
    modal.open();
    return modal;
  }
  async function askApplyConfirmation(locale, targetLabel, patchMode) {
    const { promise } = openConfirmDialog({
      title: t(locale, "editor.applyConfirmTitle"),
      message: t(locale, "editor.applyConfirmMsg", targetLabel, patchMode),
      confirmLabel: t(locale, "editor.apply"),
      cancelLabel: t(locale, "dialog.cancel")
    });
    return promise;
  }

  // src/panel/views/inspector-pane.ts
  var InspectorPane = class {
    element;
    bridge;
    toasts;
    getLocale;
    onRefreshBranch;
    onCopyNodeName;
    onMutationApplied;
    logsView;
    eventsView;
    watchesView;
    disposables = [];
    activeTab = "info";
    currentNode = null;
    currentInfo = null;
    readOnlyMode = false;
    // Load (YAML / JSON) + Draft/Diff/Apply state
    loadDoc = null;
    loadFormat = "yaml";
    loadWrap = false;
    loadError = null;
    loadLoading = false;
    draftDirty = false;
    manifestViewMode = "live";
    applyPatchMode = "merge";
    draftText = null;
    draftSavedText = null;
    applyInFlight = false;
    // Get state
    getSummary = null;
    getError = null;
    getLoading = false;
    // Describe state
    describeDoc = null;
    describeUseKubectl = false;
    describeError = null;
    describeLoading = false;
    // ConfigMap / Secret Key state
    keyData = null;
    keyRevealed = false;
    keyError = null;
    keyLoading = false;
    // Explain state
    explainContext = "";
    explainPath = "pod.spec";
    explainUseKubectl = false;
    explainResult = null;
    explainError = null;
    explainLoading = false;
    // Cluster Info state
    clusterInfo = null;
    clusterInfoError = null;
    clusterInfoLoading = false;
    watchCount = 0;
    constructor(options) {
      this.bridge = options.bridge;
      this.toasts = options.toasts;
      this.getLocale = options.getLocale;
      this.onRefreshBranch = options.onRefreshBranch;
      this.onCopyNodeName = options.onCopyNodeName;
      this.onMutationApplied = options.onMutationApplied;
      this.element = h("div", { className: "k8s-inspector-host" });
      this.logsView = new LogsView({
        bridge: this.bridge,
        toasts: this.toasts,
        getLocale: this.getLocale
      });
      this.eventsView = new EventsView({
        bridge: this.bridge,
        toasts: this.toasts,
        getLocale: this.getLocale
      });
      this.watchesView = new WatchesView({
        bridge: this.bridge,
        toasts: this.toasts,
        getLocale: this.getLocale,
        onWatchCountChange: (count) => {
          this.watchCount = count;
          if (this.currentNode || this.clusterInfo || this.explainResult || this.activeTab === "watches") {
            this.renderWorkspace();
          }
        }
      });
      this.disposables.push(
        this.bridge.onEvent("k8s:stream", (payload) => {
          if (payload.kind === "log") {
            this.logsView.handleStreamEvent(payload);
          } else if (payload.kind === "events") {
            this.eventsView.handleStreamEvent(payload);
          } else if (payload.kind === "watch") {
            this.watchesView.handleStreamEvent(payload);
          }
        })
      );
      this.disposables.push(
        this.bridge.onEpochChange(() => {
          this.logsView.reset();
          this.eventsView.reset();
          this.watchesView.reset();
        })
      );
    }
    getActiveTab() {
      return this.activeTab;
    }
    getManifestViewMode() {
      return this.manifestViewMode;
    }
    setReadOnlyMode(readOnly) {
      if (this.readOnlyMode === readOnly) return;
      this.readOnlyMode = readOnly;
      if (this.currentNode || this.activeTab === "yaml") {
        this.renderWorkspace();
      }
    }
    setDraftDirty(dirty) {
      this.draftDirty = dirty;
    }
    isDraftDirty() {
      if (this.draftDirty) return true;
      if (this.draftText === null) return false;
      return this.draftText !== getLiveDocumentText(this.loadDoc, this.loadFormat);
    }
    getSavedDraftText() {
      return this.draftSavedText;
    }
    setDraftContent(text) {
      this.draftText = text;
      this.draftDirty = text !== getLiveDocumentText(this.loadDoc, this.loadFormat);
    }
    saveDraftLocally() {
      if (this.draftText === null) return;
      this.draftSavedText = this.draftText;
      this.toasts.show({
        message: t(this.getLocale(), "editor.draftSavedToast"),
        tone: "info"
      });
      this.renderWorkspace();
    }
    showEmpty(hasContexts) {
      const locale = this.getLocale();
      this.currentNode = null;
      this.currentInfo = null;
      clear(this.element);
      this.element.appendChild(
        createEmptyState({
          icon: "kubernetes",
          title: hasContexts ? t(locale, "app.readyTitle") : t(locale, "app.noContextsTitle"),
          description: hasContexts ? t(locale, "app.readyDesc") : t(locale, "app.noContextsDesc")
        })
      );
    }
    showBootstrapError(message, onRetry) {
      const locale = this.getLocale();
      clear(this.element);
      this.element.appendChild(
        createErrorState({
          title: t(locale, "app.bootstrapUnavailable"),
          description: message,
          actionLabel: t(locale, "app.retry"),
          onAction: onRetry
        })
      );
    }
    showInfo(info, node) {
      const nodeChanged = this.currentNode?.id !== node.id;
      this.currentNode = node;
      this.currentInfo = info;
      if (nodeChanged) {
        this.loadDoc = null;
        this.loadError = null;
        this.draftDirty = false;
        this.draftText = null;
        this.draftSavedText = null;
        this.manifestViewMode = "live";
        this.getSummary = null;
        this.getError = null;
        this.describeDoc = null;
        this.describeError = null;
        this.keyData = null;
        this.keyRevealed = false;
        this.keyError = null;
        this.activeTab = "info";
      }
      this.renderWorkspace();
    }
    async openDiff(node) {
      if (this.currentNode?.id === node.id && this.loadDoc) {
        this.activeTab = "yaml";
        this.manifestViewMode = "diff";
        this.renderWorkspace();
        return;
      }
      await this.openLoad(node, { viewMode: "diff" });
    }
    async openEditDraft(node) {
      if (this.currentNode?.id === node.id && this.loadDoc) {
        this.activeTab = "yaml";
        this.manifestViewMode = "draft";
        this.renderWorkspace();
        return;
      }
      await this.openLoad(node, { viewMode: "draft" });
    }
    async openLoad(node, options = {}) {
      if (options.pinUid && this.isDraftDirty()) {
        const locale = this.getLocale();
        const { promise } = openConfirmDialog({
          title: t(locale, "inspector.unsavedDraftTitle"),
          message: t(locale, "inspector.unsavedDraftMessage"),
          confirmLabel: t(locale, "inspector.discardAndRefresh"),
          danger: true
        });
        const accepted = await promise;
        if (!accepted) return;
        this.draftDirty = false;
        this.draftText = null;
        this.draftSavedText = null;
      }
      const sameNode = this.currentNode?.id === node.id;
      this.currentNode = node;
      this.activeTab = "yaml";
      if (options.format) this.loadFormat = options.format;
      if (options.viewMode) this.manifestViewMode = options.viewMode;
      const expectedUid = options.pinUid && sameNode ? this.loadDoc?.uid ?? node.resource?.uid : void 0;
      this.loadLoading = true;
      this.loadError = null;
      this.renderWorkspace();
      const res = await this.bridge.op(
        {
          op: "inspect.load",
          context: node.context,
          namespace: node.namespace,
          params: {
            context: node.context,
            resource: node.resource,
            expectedUid,
            format: this.loadFormat
          }
        },
        { scope: "inspect:load" }
      );
      if (res.stale) return;
      this.loadLoading = false;
      if (!res.response.ok) {
        this.loadError = { code: res.response.error.code, message: res.response.error.message };
        this.renderWorkspace();
        return;
      }
      this.loadDoc = res.response.data;
      this.loadFormat = res.response.data.format;
      this.draftDirty = false;
      this.draftText = null;
      this.draftSavedText = null;
      this.renderWorkspace();
    }
    async openGet(node) {
      this.currentNode = node;
      this.activeTab = "get";
      this.getLoading = true;
      this.getError = null;
      this.renderWorkspace();
      const res = await this.bridge.op(
        {
          op: "inspect.get",
          context: node.context,
          namespace: node.namespace,
          params: {
            context: node.context,
            resource: node.resource,
            nodeKind: node.kind,
            namespace: node.namespace
          }
        },
        { scope: "inspect:get" }
      );
      if (res.stale) return;
      this.getLoading = false;
      if (!res.response.ok) {
        this.getError = res.response.error.message;
        this.renderWorkspace();
        return;
      }
      this.getSummary = res.response.data;
      this.renderWorkspace();
    }
    async openDescribe(node, useKubectl) {
      this.currentNode = node;
      this.activeTab = "describe";
      if (useKubectl !== void 0) {
        this.describeUseKubectl = useKubectl;
      }
      this.describeLoading = true;
      this.describeError = null;
      this.renderWorkspace();
      const res = await this.bridge.op(
        {
          op: "inspect.describe",
          context: node.context,
          namespace: node.namespace,
          params: {
            context: node.context,
            resource: node.resource,
            useKubectl: this.describeUseKubectl
          }
        },
        { scope: "inspect:describe" }
      );
      if (res.stale) return;
      this.describeLoading = false;
      if (!res.response.ok) {
        this.describeError = res.response.error.message;
        this.renderWorkspace();
        return;
      }
      this.describeDoc = res.response.data;
      this.renderWorkspace();
    }
    async openConfigKey(node) {
      this.currentNode = node;
      this.activeTab = "key";
      this.keyRevealed = false;
      this.keyLoading = true;
      this.keyError = null;
      this.renderWorkspace();
      const kind = node.resource?.kind === "Secret" ? "Secret" : "ConfigMap";
      const res = await this.bridge.op(
        {
          op: "inspect.loadConfigKey",
          context: node.context,
          namespace: node.namespace,
          params: {
            context: node.context,
            kind,
            name: node.resource?.name ?? "",
            namespace: node.namespace ?? node.resource?.namespace ?? "default",
            key: node.resource?.key ?? node.label,
            expectedUid: node.resource?.uid
          }
        },
        { scope: "inspect:key" }
      );
      if (res.stale) return;
      this.keyLoading = false;
      if (!res.response.ok) {
        this.keyError = res.response.error.message;
        this.renderWorkspace();
        return;
      }
      this.keyData = res.response.data;
      this.renderWorkspace();
    }
    async openLogs(node) {
      this.currentNode = node;
      this.activeTab = "logs";
      this.renderWorkspace();
      await this.logsView.loadForNode(node, true);
    }
    async openEvents(node, follow = false) {
      this.currentNode = node;
      this.activeTab = "events";
      this.renderWorkspace();
      const isObject = node.kind !== "context" && node.kind !== "namespace" && node.kind !== "group" && node.kind !== "subgroup";
      await this.eventsView.loadEvents({
        context: node.context,
        namespace: node.kind === "namespace" ? node.copyValue : node.namespace,
        involvedObjectName: isObject ? node.resource?.name : void 0,
        involvedObjectUid: isObject ? node.resource?.uid : void 0,
        follow
      });
    }
    async openExplain(context, initialPath) {
      this.explainContext = context;
      if (initialPath) {
        this.explainPath = initialPath;
      }
      this.activeTab = "explain";
      this.explainLoading = true;
      this.explainError = null;
      this.renderWorkspace();
      const res = await this.bridge.op(
        {
          op: "inspect.explain",
          context,
          params: {
            context,
            fieldPath: this.explainPath,
            useKubectl: this.explainUseKubectl
          }
        },
        { scope: "inspect:explain" }
      );
      if (res.stale) return;
      this.explainLoading = false;
      if (!res.response.ok) {
        this.explainError = res.response.error.message;
        this.renderWorkspace();
        return;
      }
      this.explainResult = res.response.data;
      this.renderWorkspace();
    }
    async openClusterInfo(context) {
      this.activeTab = "cluster-info";
      this.clusterInfoLoading = true;
      this.clusterInfoError = null;
      this.renderWorkspace();
      const res = await this.bridge.op(
        {
          op: "inspect.clusterInfo",
          context,
          params: { context }
        },
        { scope: "inspect:clusterInfo" }
      );
      if (res.stale) return;
      this.clusterInfoLoading = false;
      if (!res.response.ok) {
        this.clusterInfoError = res.response.error.message;
        this.renderWorkspace();
        return;
      }
      this.clusterInfo = res.response.data;
      this.renderWorkspace();
    }
    async addWatch(node) {
      this.currentNode = node;
      this.activeTab = "watches";
      this.renderWorkspace();
      await this.watchesView.addWatchForNode(node);
    }
    async openWatches(context) {
      this.activeTab = "watches";
      this.renderWorkspace();
      await this.watchesView.refreshList(context);
    }
    syncWatchSetting(enabled) {
      if (!enabled) {
        this.eventsView.reset();
        this.watchesView.reset();
      }
    }
    dispose() {
      this.logsView.dispose();
      this.eventsView.dispose();
      for (const d of this.disposables.splice(0)) {
        d.dispose();
      }
    }
    renderWorkspace() {
      const locale = this.getLocale();
      const node = this.currentNode;
      clear(this.element);
      const tabsList = [];
      if (this.currentInfo && node) {
        tabsList.push({
          id: "info",
          label: t(locale, "info.tabSummary"),
          icon: "info",
          render: () => this.renderInfoTab(this.currentInfo, node)
        });
      }
      const actions = new Set(node?.actions ?? []);
      if (actions.has("load") || this.loadDoc || this.activeTab === "yaml") {
        tabsList.push({
          id: "yaml",
          label: t(locale, "inspector.tabYaml"),
          icon: "file",
          render: () => this.renderYamlTab()
        });
      }
      if (actions.has("get") || this.getSummary || this.activeTab === "get") {
        tabsList.push({
          id: "get",
          label: t(locale, "inspector.tabGet"),
          icon: "table",
          render: () => this.renderGetTab()
        });
      }
      if (actions.has("describe") || this.describeDoc || this.activeTab === "describe") {
        tabsList.push({
          id: "describe",
          label: t(locale, "inspector.tabDescribe"),
          icon: "info",
          render: () => this.renderDescribeTab()
        });
      }
      if (actions.has("load-config-key") || this.keyData || this.activeTab === "key") {
        tabsList.push({
          id: "key",
          label: t(locale, "inspector.tabKey"),
          icon: node?.resource?.kind === "Secret" ? "secret" : "config",
          render: () => this.renderKeyTab()
        });
      }
      if (actions.has("logs") || this.logsView.getSessionId() || this.activeTab === "logs") {
        tabsList.push({
          id: "logs",
          label: t(locale, "inspector.tabLogs"),
          icon: "logs",
          render: () => this.logsView.element
        });
      }
      if (actions.has("show-events") || actions.has("follow-events") || this.eventsView.isFollowing() || this.activeTab === "events") {
        tabsList.push({
          id: "events",
          label: t(locale, "inspector.tabEvents"),
          icon: "events",
          render: () => this.eventsView.element
        });
      }
      if (actions.has("explain") || this.explainResult || this.activeTab === "explain") {
        tabsList.push({
          id: "explain",
          label: t(locale, "inspector.tabExplain"),
          icon: "book",
          render: () => this.renderExplainTab()
        });
      }
      if (actions.has("cluster-info") || this.clusterInfo || this.activeTab === "cluster-info") {
        tabsList.push({
          id: "cluster-info",
          label: t(locale, "inspector.tabClusterInfo"),
          icon: "cluster",
          render: () => this.renderClusterInfoTab()
        });
      }
      if (this.watchCount > 0 || actions.has("add-watch") || this.activeTab === "watches") {
        tabsList.push({
          id: "watches",
          label: t(locale, "inspector.tabWatches"),
          icon: "watch",
          badge: this.watchCount > 0 ? String(this.watchCount) : void 0,
          render: () => this.watchesView.element
        });
      }
      if (tabsList.length === 0) {
        return;
      }
      const tabs = new Tabs(tabsList, this.activeTab, (tabId) => {
        this.activeTab = tabId;
        if (node) {
          if (tabId === "yaml" && !this.loadDoc && !this.loadLoading) {
            void this.openLoad(node);
          } else if (tabId === "get" && !this.getSummary && !this.getLoading) {
            void this.openGet(node);
          } else if (tabId === "describe" && !this.describeDoc && !this.describeLoading) {
            void this.openDescribe(node);
          } else if (tabId === "key" && !this.keyData && !this.keyLoading) {
            void this.openConfigKey(node);
          } else if (tabId === "logs" && !this.logsView.getSessionId()) {
            void this.openLogs(node);
          } else if (tabId === "events" && this.eventsView.getEvents().length === 0) {
            void this.openEvents(node, false);
          } else if (tabId === "explain" && !this.explainResult && !this.explainLoading) {
            const initial = (node.resource?.kind ?? "pod").toLowerCase();
            void this.openExplain(node.context, initial === "context" ? "pod.spec" : initial);
          } else if (tabId === "cluster-info" && !this.clusterInfo && !this.clusterInfoLoading) {
            void this.openClusterInfo(node.context);
          } else if (tabId === "watches") {
            void this.watchesView.refreshList(node.context);
          }
        }
      });
      this.element.appendChild(tabs.element);
    }
    renderInfoTab(info, dto) {
      const locale = this.getLocale();
      const actions = new Set(dto.actions);
      const actionRow = h(
        "div",
        { className: "k8s-info-actions" },
        dto.copyValue ? h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            onClick: () => this.onCopyNodeName(dto)
          },
          createIcon("copy", "", 12),
          t(locale, "action.copyName")
        ) : null,
        dto.expandable ? h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            onClick: () => this.onRefreshBranch(dto.id)
          },
          createIcon("refresh", "", 12),
          t(locale, "action.refreshBranch")
        ) : null,
        actions.has("load") ? h(
          "button",
          { type: "button", className: "k8s-btn k8s-btn-xs", onClick: () => void this.openLoad(dto) },
          createIcon("file", "", 12),
          t(locale, "action.load")
        ) : null,
        actions.has("describe") ? h(
          "button",
          { type: "button", className: "k8s-btn k8s-btn-xs", onClick: () => void this.openDescribe(dto) },
          createIcon("info", "", 12),
          t(locale, "action.describe")
        ) : null,
        actions.has("load-config-key") ? h(
          "button",
          { type: "button", className: "k8s-btn k8s-btn-xs k8s-btn-primary", onClick: () => void this.openConfigKey(dto) },
          createIcon(dto.resource?.kind === "Secret" ? "secret" : "config", "", 12),
          t(locale, "action.loadConfigKey")
        ) : null,
        actions.has("logs") ? h(
          "button",
          { type: "button", className: "k8s-btn k8s-btn-xs", onClick: () => void this.openLogs(dto) },
          createIcon("logs", "", 12),
          t(locale, "action.logs")
        ) : null,
        actions.has("cluster-info") ? h(
          "button",
          { type: "button", className: "k8s-btn k8s-btn-xs", onClick: () => void this.openClusterInfo(dto.context) },
          createIcon("cluster", "", 12),
          t(locale, "action.clusterInfo")
        ) : null
      );
      const grid = h(
        "dl",
        { className: "k8s-info-grid" },
        ...info.fields.flatMap((field) => [
          h("dt", { className: "k8s-info-key" }, field.labelKey ? t(locale, field.labelKey) : field.label),
          h("dd", { className: field.mono ? "k8s-info-val k8s-mono" : "k8s-info-val" }, field.value)
        ])
      );
      const hasHiddenSecretKey = Boolean(info.warningKeys?.includes("info.secretValuesHidden"));
      const renderedWarnings = [
        ...(info.warningKeys ?? []).map((key) => t(locale, key)),
        ...(info.warnings ?? []).filter(
          (w) => !(hasHiddenSecretKey && w === "Secret values are never exposed in tree listings.")
        )
      ];
      const warningsBlock = renderedWarnings.length > 0 ? h(
        "div",
        { className: "k8s-info-warnings" },
        h("div", { className: "k8s-info-warnings-title" }, t(locale, "info.warningsTitle")),
        ...renderedWarnings.map((w) => h("p", { className: "k8s-info-warning-item" }, w))
      ) : null;
      return h(
        "div",
        { className: "k8s-inspector-body" },
        h(
          "div",
          { className: "k8s-info-header" },
          h(
            "div",
            { className: "k8s-info-heading" },
            h("div", { className: "k8s-state-title" }, info.title),
            info.subtitle ? h("div", { className: "k8s-muted-text" }, info.subtitle) : null
          ),
          actionRow
        ),
        grid,
        warningsBlock
      );
    }
    renderYamlTab() {
      const locale = this.getLocale();
      const node = this.currentNode;
      const widthPx = this.element.clientWidth || (typeof window !== "undefined" ? window.innerWidth : 0);
      return renderManifestEditorTab({
        locale,
        bridge: this.bridge,
        toasts: this.toasts,
        node,
        doc: this.loadDoc,
        format: this.loadFormat,
        wrap: this.loadWrap,
        loading: this.loadLoading,
        error: this.loadError,
        readOnlyMode: this.readOnlyMode,
        viewMode: this.manifestViewMode,
        patchMode: this.applyPatchMode,
        draftText: this.draftText,
        draftSavedText: this.draftSavedText,
        applying: this.applyInFlight,
        containerWidthPx: widthPx,
        onFormatChange: (fmt) => {
          this.loadFormat = fmt;
          if (this.loadDoc && node) {
            const hasText = fmt === "json" ? Boolean(this.loadDoc.json) : Boolean(this.loadDoc.yaml);
            if (!hasText) {
              void this.openLoad(node, { format: fmt });
              return;
            }
          }
          this.renderWorkspace();
        },
        onViewModeChange: (mode) => {
          this.manifestViewMode = mode;
          this.renderWorkspace();
        },
        onPatchModeChange: (mode) => {
          this.applyPatchMode = mode;
        },
        onToggleWrap: () => {
          this.loadWrap = !this.loadWrap;
          this.renderWorkspace();
        },
        onRefresh: (pinUid) => {
          if (node) void this.openLoad(node, { format: this.loadFormat, pinUid });
        },
        onDraftInput: (nextText) => {
          this.setDraftContent(nextText);
        },
        onSaveDraft: () => {
          this.saveDraftLocally();
        },
        onDiscardDraft: () => {
          this.draftText = null;
          this.draftSavedText = null;
          this.draftDirty = false;
          this.manifestViewMode = "live";
          this.renderWorkspace();
        },
        onApply: () => {
          void this.applyCurrentDraft();
        }
      });
    }
    async applyCurrentDraft() {
      const locale = this.getLocale();
      const node = this.currentNode;
      const doc = this.loadDoc;
      if (this.readOnlyMode || !node || !doc || this.draftText === null) {
        return;
      }
      const targetLabel = doc.namespace ? `${doc.kind} ${doc.namespace}/${doc.name}` : `${doc.kind} ${doc.name}`;
      const accepted = await askApplyConfirmation(locale, targetLabel, this.applyPatchMode);
      if (!accepted) return;
      this.applyInFlight = true;
      this.renderWorkspace();
      const staged = await stagePayloadIfLarge(this.bridge, this.draftText);
      if (!staged.ok) {
        this.applyInFlight = false;
        this.toasts.show({ message: staged.message, tone: "error" });
        this.renderWorkspace();
        return;
      }
      const res = await this.bridge.op({
        op: "mutations.apply",
        context: node.context,
        namespace: node.namespace,
        params: {
          context: node.context,
          resource: node.resource,
          yaml: staged.yaml,
          uploadId: staged.uploadId,
          expectedUid: doc.uid,
          expectedResourceVersion: doc.resourceVersion,
          mode: this.applyPatchMode,
          confirmed: true
        }
      });
      this.applyInFlight = false;
      if (res.stale) return;
      if (!res.response.ok) {
        this.toasts.show({ message: res.response.error.message, tone: "error" });
        this.renderWorkspace();
        return;
      }
      this.draftText = null;
      this.draftSavedText = null;
      this.draftDirty = false;
      this.manifestViewMode = "live";
      this.toasts.show({
        message: res.response.data.message || t(locale, "editor.applySuccess", doc.name),
        tone: "success"
      });
      this.onMutationApplied?.(node);
      await this.openLoad(node, { format: this.loadFormat, pinUid: false, viewMode: "live" });
    }
    renderGetTab() {
      const node = this.currentNode;
      return renderGetTabView({
        locale: this.getLocale(),
        hasNode: Boolean(node),
        loading: this.getLoading,
        error: this.getError,
        summary: this.getSummary,
        onRefresh: () => {
          if (node) void this.openGet(node);
        }
      });
    }
    renderDescribeTab() {
      const node = this.currentNode;
      return renderDescribeTabView({
        locale: this.getLocale(),
        hasNode: Boolean(node),
        loading: this.describeLoading,
        error: this.describeError,
        useKubectl: this.describeUseKubectl,
        doc: this.describeDoc,
        onRefresh: () => {
          if (node) void this.openDescribe(node, this.describeUseKubectl);
        },
        onToggleKubectl: (next) => {
          if (node) void this.openDescribe(node, next);
        }
      });
    }
    renderKeyTab() {
      const node = this.currentNode;
      return renderKeyTabView({
        locale: this.getLocale(),
        loading: this.keyLoading,
        error: this.keyError,
        data: this.keyData,
        revealed: this.keyRevealed,
        toasts: this.toasts,
        onToggleReveal: () => {
          this.keyRevealed = !this.keyRevealed;
          this.renderWorkspace();
        },
        onRefresh: () => {
          if (node) void this.openConfigKey(node);
        }
      });
    }
    renderExplainTab() {
      const ctx = this.explainContext || this.currentNode?.context || "";
      return renderExplainTabView({
        locale: this.getLocale(),
        hasContext: Boolean(ctx),
        fieldPath: this.explainPath,
        useKubectl: this.explainUseKubectl,
        loading: this.explainLoading,
        error: this.explainError,
        result: this.explainResult,
        onFieldPathChange: (next) => {
          this.explainPath = next;
        },
        onToggleKubectl: (next) => {
          this.explainUseKubectl = next;
        },
        onRun: (path) => {
          if (ctx) void this.openExplain(ctx, path);
        }
      });
    }
    renderClusterInfoTab() {
      const ctx = this.currentNode?.context || this.clusterInfo?.context || "";
      return renderClusterInfoTabView({
        locale: this.getLocale(),
        hasContext: Boolean(ctx),
        loading: this.clusterInfoLoading,
        error: this.clusterInfoError,
        info: this.clusterInfo,
        onRefresh: () => {
          if (ctx) void this.openClusterInfo(ctx);
        }
      });
    }
  };

  // src/panel/views/mutation-dialogs.ts
  async function openDeleteResourceDialog(deps) {
    const { locale, node, deleteNow } = deps;
    const kind = node.resource?.kind ?? node.kind;
    const name = node.resource?.name ?? node.copyValue;
    if (deps.readOnlyMode) {
      deps.toasts.show({ message: t(locale, "editor.readOnlyNotice"), tone: "warning" });
      return false;
    }
    const { promise } = openConfirmDialog({
      title: deleteNow ? t(locale, "dialog.deleteNowTitle", kind, name) : t(locale, "dialog.deleteTitle", kind, name),
      message: deleteNow ? t(locale, "dialog.deleteNowMsg", kind, name) : t(locale, "dialog.deleteMsg", kind, name),
      confirmLabel: deleteNow ? t(locale, "action.deleteNow") : t(locale, "action.delete"),
      cancelLabel: t(locale, "dialog.cancel"),
      danger: true,
      requireExactMatch: name,
      matchPrompt: t(locale, "dialog.typeToConfirm", name)
    });
    const accepted = await promise;
    if (!accepted) return false;
    const res = await deps.bridge.op({
      op: "mutations.delete",
      context: node.context,
      namespace: node.namespace,
      params: {
        context: node.context,
        resource: node.resource,
        confirmName: name,
        deleteNow,
        expectedUid: node.resource?.uid,
        expectedResourceVersion: node.resource?.resourceVersion
      }
    });
    if (res.stale) return false;
    if (!res.response.ok) {
      deps.toasts.show({ message: res.response.error.message, tone: "error" });
      return false;
    }
    deps.toasts.show({ message: res.response.data.message, tone: "success" });
    deps.onSuccess?.(res.response.data);
    return true;
  }
  function openScaleDialog(deps) {
    const { locale, node } = deps;
    const kind = node.resource?.kind ?? "Deployment";
    const name = node.resource?.name ?? node.label;
    const currentDesired = (() => {
      const raw = node.resource?.replicas ?? "";
      const slash = raw.indexOf("/");
      if (slash >= 0) {
        const parsed = Number(raw.slice(slash + 1));
        if (Number.isInteger(parsed) && parsed >= 0) return parsed;
      }
      return 1;
    })();
    const errorEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
    const replicasInput = h("input", {
      type: "number",
      className: "k8s-input k8s-mono",
      value: String(currentDesired),
      attrs: { min: "0", max: "10000", step: "1", "aria-label": t(locale, "dialog.scaleReplicas") },
      onInput: () => {
        errorEl.hidden = true;
      }
    });
    const submitBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-primary",
        disabled: deps.readOnlyMode,
        onClick: () => {
          void (async () => {
            const val = Number(replicasInput.value.trim());
            if (!Number.isInteger(val) || val < 0 || val > 1e4) {
              errorEl.textContent = "Replicas must be an integer between 0 and 10000.";
              errorEl.hidden = false;
              return;
            }
            submitBtn.disabled = true;
            const res = await deps.bridge.op({
              op: "mutations.scale",
              context: node.context,
              namespace: node.namespace,
              params: {
                context: node.context,
                resource: node.resource,
                replicas: val,
                expectedUid: node.resource?.uid,
                expectedResourceVersion: node.resource?.resourceVersion,
                confirmed: true
              }
            });
            submitBtn.disabled = deps.readOnlyMode;
            if (res.stale) return;
            if (!res.response.ok) {
              errorEl.textContent = res.response.error.message;
              errorEl.hidden = false;
              return;
            }
            deps.toasts.show({ message: res.response.data.message, tone: "success" });
            modal.close();
            deps.onSuccess?.(res.response.data);
          })();
        }
      },
      t(locale, "dialog.scaleSubmit")
    );
    const modal = new Modal({
      title: t(locale, "dialog.scaleTitle", kind, name),
      width: "sm",
      body: [
        ...deps.readOnlyMode ? [h("div", { className: "k8s-notice k8s-notice-warning" }, t(locale, "editor.readOnlyNotice"))] : [],
        h(
          "label",
          { className: "k8s-field" },
          h("span", { className: "k8s-field-label" }, t(locale, "dialog.scaleReplicas")),
          replicasInput
        ),
        errorEl
      ],
      footer: [
        h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.cancel")),
        submitBtn
      ]
    });
    modal.open();
    return modal;
  }
  function openExposeDialog(deps) {
    const { locale, node } = deps;
    const kind = node.resource?.kind ?? "Deployment";
    const name = node.resource?.name ?? node.label;
    const errorEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
    const svcNameInput = h("input", {
      type: "text",
      className: "k8s-input k8s-mono",
      value: `${name}-svc`.slice(0, 63),
      attrs: { "aria-label": t(locale, "dialog.exposeServiceName") }
    });
    const portInput = h("input", {
      type: "number",
      className: "k8s-input k8s-mono",
      value: "80",
      attrs: { min: "1", max: "65535", "aria-label": t(locale, "dialog.exposePort") }
    });
    const targetPortInput = h("input", {
      type: "text",
      className: "k8s-input k8s-mono",
      placeholder: "8080",
      attrs: { "aria-label": t(locale, "dialog.exposeTargetPort") }
    });
    const protocolSelect = h(
      "select",
      { className: "k8s-select", attrs: { "aria-label": t(locale, "dialog.exposeProtocol") } },
      h("option", { value: "TCP", selected: true }, "TCP"),
      h("option", { value: "UDP" }, "UDP"),
      h("option", { value: "SCTP" }, "SCTP")
    );
    const typeSelect = h(
      "select",
      { className: "k8s-select", attrs: { "aria-label": t(locale, "dialog.exposeServiceType") } },
      h("option", { value: "ClusterIP", selected: true }, "ClusterIP"),
      h("option", { value: "NodePort" }, "NodePort"),
      h("option", { value: "LoadBalancer" }, "LoadBalancer")
    );
    const submitBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-primary",
        disabled: deps.readOnlyMode,
        onClick: () => {
          void (async () => {
            errorEl.hidden = true;
            const serviceName = svcNameInput.value.trim();
            const port = Number(portInput.value.trim());
            const rawTarget = targetPortInput.value.trim();
            if (!serviceName) {
              errorEl.textContent = "Service name is required.";
              errorEl.hidden = false;
              return;
            }
            if (!Number.isInteger(port) || port < 1 || port > 65535) {
              errorEl.textContent = "Port must be an integer between 1 and 65535.";
              errorEl.hidden = false;
              return;
            }
            submitBtn.disabled = true;
            const res = await deps.bridge.op({
              op: "mutations.expose",
              context: node.context,
              namespace: node.namespace,
              params: {
                context: node.context,
                resource: node.resource,
                serviceName,
                port,
                targetPort: rawTarget ? /^\d+$/.test(rawTarget) ? Number(rawTarget) : rawTarget : void 0,
                protocol: protocolSelect.value,
                serviceType: typeSelect.value,
                expectedUid: node.resource?.uid,
                confirmed: true
              }
            });
            submitBtn.disabled = deps.readOnlyMode;
            if (res.stale) return;
            if (!res.response.ok) {
              errorEl.textContent = res.response.error.message;
              errorEl.hidden = false;
              return;
            }
            deps.toasts.show({ message: res.response.data.message, tone: "success" });
            modal.close();
            deps.onSuccess?.(res.response.data);
          })();
        }
      },
      t(locale, "dialog.exposeSubmit")
    );
    const modal = new Modal({
      title: t(locale, "dialog.exposeTitle", kind, name),
      width: "md",
      body: [
        ...deps.readOnlyMode ? [h("div", { className: "k8s-notice k8s-notice-warning" }, t(locale, "editor.readOnlyNotice"))] : [],
        h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "dialog.exposeServiceName")), svcNameInput),
        h(
          "div",
          { className: "k8s-form-grid" },
          h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "dialog.exposePort")), portInput),
          h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "dialog.exposeTargetPort")), targetPortInput)
        ),
        h(
          "div",
          { className: "k8s-form-grid" },
          h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "dialog.exposeProtocol")), protocolSelect),
          h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "dialog.exposeServiceType")), typeSelect)
        ),
        errorEl
      ],
      footer: [
        h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.cancel")),
        submitBtn
      ]
    });
    modal.open();
    return modal;
  }
  function openRunCronJobDialog(deps) {
    const { locale, node } = deps;
    const name = node.resource?.name ?? node.label;
    const errorEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
    const jobNameInput = h("input", {
      type: "text",
      className: "k8s-input k8s-mono",
      placeholder: `${name}-manual-...`,
      attrs: { "aria-label": t(locale, "dialog.runCronJobName") }
    });
    const submitBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-primary",
        disabled: deps.readOnlyMode,
        onClick: () => {
          void (async () => {
            errorEl.hidden = true;
            submitBtn.disabled = true;
            const res = await deps.bridge.op({
              op: "mutations.runCronJobNow",
              context: node.context,
              namespace: node.namespace,
              params: {
                context: node.context,
                resource: node.resource,
                jobName: jobNameInput.value.trim() || void 0,
                expectedUid: node.resource?.uid,
                confirmed: true
              }
            });
            submitBtn.disabled = deps.readOnlyMode;
            if (res.stale) return;
            if (!res.response.ok) {
              errorEl.textContent = res.response.error.message;
              errorEl.hidden = false;
              return;
            }
            deps.toasts.show({ message: res.response.data.message, tone: "success" });
            modal.close();
            deps.onSuccess?.(res.response.data);
          })();
        }
      },
      t(locale, "dialog.runCronSubmit")
    );
    const modal = new Modal({
      title: t(locale, "dialog.runCronTitle", name),
      width: "sm",
      body: [
        h("p", { className: "k8s-modal-message" }, t(locale, "dialog.runCronMsg", name)),
        ...deps.readOnlyMode ? [h("div", { className: "k8s-notice k8s-notice-warning" }, t(locale, "editor.readOnlyNotice"))] : [],
        h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "dialog.runCronJobName")), jobNameInput),
        errorEl
      ],
      footer: [
        h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.cancel")),
        submitBtn
      ]
    });
    modal.open();
    return modal;
  }
  function openAddKeyDialog(deps) {
    const { locale, node } = deps;
    const kind = node.kind === "secret" || node.resource?.kind === "Secret" ? "Secret" : "ConfigMap";
    const name = node.resource?.name ?? node.label;
    const namespace = node.namespace ?? node.resource?.namespace ?? "default";
    const isSecret = kind === "Secret";
    const errorEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
    const keyInput = h("input", {
      type: "text",
      className: "k8s-input k8s-mono",
      placeholder: "config.yaml",
      attrs: { "aria-label": t(locale, "dialog.addKeyName"), autocomplete: "off" }
    });
    const secretValueInput = h("input", {
      type: "password",
      className: "k8s-input k8s-mono",
      attrs: { "aria-label": t(locale, "dialog.addKeyValue"), autocomplete: "new-password" }
    });
    const cmValueTextarea = h("textarea", {
      className: "k8s-editor-textarea k8s-code-pane",
      rows: 6,
      dir: "ltr",
      attrs: { "aria-label": t(locale, "dialog.addKeyValue"), spellcheck: "false" }
    });
    let revealed = false;
    const revealBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-xs",
        onClick: () => {
          revealed = !revealed;
          secretValueInput.type = revealed ? "text" : "password";
          revealBtn.textContent = revealed ? t(locale, "key.mask") : t(locale, "key.reveal");
        }
      },
      t(locale, "key.reveal")
    );
    const sendAddKey = async (allowOverwrite) => {
      const key = keyInput.value.trim();
      const value = isSecret ? secretValueInput.value : cmValueTextarea.value;
      if (!key) {
        errorEl.textContent = "Key name is required.";
        errorEl.hidden = false;
        return;
      }
      submitBtn.disabled = true;
      errorEl.hidden = true;
      const res = await deps.bridge.op({
        op: "mutations.addConfigKey",
        context: node.context,
        namespace,
        params: {
          context: node.context,
          kind,
          name,
          namespace,
          key,
          value,
          allowOverwrite,
          expectedUid: node.resource?.uid,
          expectedResourceVersion: node.resource?.resourceVersion,
          confirmed: true
        }
      });
      submitBtn.disabled = deps.readOnlyMode;
      if (res.stale) return;
      if (!res.response.ok) {
        if (!allowOverwrite && res.response.error.code === "CONFLICT" && res.response.error.details?.keyExists === true) {
          const { promise } = openConfirmDialog({
            title: t(locale, "dialog.addKeyOverwriteTitle"),
            message: t(locale, "dialog.addKeyOverwriteMsg", key, kind, name),
            confirmLabel: t(locale, "dialog.confirm"),
            cancelLabel: t(locale, "dialog.cancel"),
            danger: true
          });
          const accepted = await promise;
          if (accepted) {
            await sendAddKey(true);
          }
          return;
        }
        errorEl.textContent = res.response.error.message;
        errorEl.hidden = false;
        return;
      }
      deps.toasts.show({ message: res.response.data.message, tone: "success" });
      modal.close();
      deps.onSuccess?.(res.response.data);
    };
    const submitBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-primary",
        disabled: deps.readOnlyMode,
        onClick: () => {
          void sendAddKey(false);
        }
      },
      t(locale, "dialog.addKeySubmit")
    );
    const valueField = isSecret ? h(
      "div",
      { className: "k8s-field" },
      h(
        "div",
        { className: "k8s-field-label-row" },
        h("span", { className: "k8s-field-label" }, t(locale, "dialog.addKeyValue")),
        revealBtn
      ),
      secretValueInput,
      h("div", { className: "k8s-muted-text" }, t(locale, "dialog.addKeySecretHint"))
    ) : h(
      "label",
      { className: "k8s-field" },
      h("span", { className: "k8s-field-label" }, t(locale, "dialog.addKeyValue")),
      cmValueTextarea
    );
    const modal = new Modal({
      title: t(locale, "dialog.addKeyTitle", kind, name),
      width: "md",
      body: [
        ...deps.readOnlyMode ? [h("div", { className: "k8s-notice k8s-notice-warning" }, t(locale, "editor.readOnlyNotice"))] : [],
        h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "dialog.addKeyName")), keyInput),
        valueField,
        errorEl
      ],
      footer: [
        h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.cancel")),
        submitBtn
      ]
    });
    modal.open();
    return modal;
  }
  async function openDeleteKeyDialog(deps) {
    const { locale, node } = deps;
    const kind = node.resource?.kind === "Secret" ? "Secret" : "ConfigMap";
    const name = node.resource?.name ?? "";
    const namespace = node.namespace ?? node.resource?.namespace ?? "default";
    const key = node.resource?.key ?? node.label;
    if (deps.readOnlyMode) {
      deps.toasts.show({ message: t(locale, "editor.readOnlyNotice"), tone: "warning" });
      return false;
    }
    const { promise } = openConfirmDialog({
      title: t(locale, "dialog.deleteKeyTitle", key, kind, name),
      message: t(locale, "dialog.deleteKeyMsg", key),
      confirmLabel: t(locale, "action.deleteKey"),
      cancelLabel: t(locale, "dialog.cancel"),
      danger: true,
      requireExactMatch: key,
      matchPrompt: t(locale, "dialog.typeToConfirm", key)
    });
    const accepted = await promise;
    if (!accepted) return false;
    const res = await deps.bridge.op({
      op: "mutations.deleteConfigKey",
      context: node.context,
      namespace,
      params: {
        context: node.context,
        kind,
        name,
        namespace,
        key,
        confirmName: key,
        expectedUid: node.resource?.uid,
        expectedResourceVersion: node.resource?.resourceVersion
      }
    });
    if (res.stale) return false;
    if (!res.response.ok) {
      deps.toasts.show({ message: res.response.error.message, tone: "error" });
      return false;
    }
    deps.toasts.show({ message: res.response.data.message, tone: "success" });
    deps.onSuccess?.(res.response.data);
    return true;
  }
  async function openDeleteNamespaceDialog(deps) {
    const { locale, node } = deps;
    const nsName = node.resource?.name ?? node.copyValue;
    if (deps.readOnlyMode) {
      deps.toasts.show({ message: t(locale, "editor.readOnlyNotice"), tone: "warning" });
      return false;
    }
    const { promise } = openConfirmDialog({
      title: t(locale, "dialog.deleteNsTitle", nsName),
      message: t(locale, "dialog.deleteNsMsg", nsName),
      confirmLabel: t(locale, "action.deleteNamespace"),
      cancelLabel: t(locale, "dialog.cancel"),
      danger: true,
      requireExactMatch: nsName,
      matchPrompt: t(locale, "dialog.typeToConfirm", nsName)
    });
    const accepted = await promise;
    if (!accepted) return false;
    const res = await deps.bridge.op({
      op: "mutations.deleteNamespace",
      context: node.context,
      params: {
        context: node.context,
        name: nsName,
        confirmName: nsName,
        expectedUid: node.resource?.uid
      }
    });
    if (res.stale) return false;
    if (!res.response.ok) {
      deps.toasts.show({ message: res.response.error.message, tone: "error" });
      return false;
    }
    const data = res.response.data;
    deps.toasts.show({ message: data.message, tone: "success" });
    const totalActive = Object.values(data.activeResourceSummary).reduce((a, b) => a + b, 0);
    if (totalActive > 0 || data.steps.some((s) => !s.ok)) {
      const stepList = h(
        "ul",
        { className: "k8s-step-list" },
        ...data.steps.map(
          (s) => h(
            "li",
            { className: s.ok ? "k8s-step-ok" : "k8s-step-warn" },
            h("strong", { className: "k8s-mono" }, `${s.step}: `),
            s.detail
          )
        )
      );
      const reportModal = new Modal({
        title: t(locale, "dialog.deleteNsSteps"),
        width: "md",
        body: [h("p", { className: "k8s-modal-message" }, data.message), stepList],
        footer: [
          h("button", { type: "button", className: "k8s-btn", onClick: () => reportModal.close() }, t(locale, "dialog.close"))
        ]
      });
      reportModal.open();
    }
    deps.onSuccess?.(data);
    return true;
  }
  function openDeleteContextDialog(deps) {
    const { locale, contextName } = deps;
    const planHost = h("div", { className: "k8s-delete-ctx-plan" }, h("div", { className: "k8s-muted-text" }, t(locale, "dialog.deleteCtxLoading")));
    const errorEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
    let deleteCluster = false;
    let deleteUser = false;
    let planLoaded = false;
    const matchInput = h("input", {
      type: "text",
      className: "k8s-input k8s-mono",
      placeholder: contextName,
      attrs: { "aria-label": t(locale, "dialog.typeToConfirm", contextName), autocomplete: "off" },
      onInput: () => {
        syncButton();
      }
    });
    const submitBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-danger",
        disabled: true,
        onClick: () => {
          void (async () => {
            submitBtn.disabled = true;
            errorEl.hidden = true;
            const res = await deps.bridge.op(
              {
                op: "kubeconfig.deleteContext",
                params: {
                  contextName,
                  confirmName: matchInput.value,
                  deleteUnusedCluster: deleteCluster,
                  deleteUnusedUser: deleteUser
                }
              },
              { scope: "kubeconfig:deleteContext", bindEpoch: false }
            );
            if (res.stale) return;
            if (!res.response.ok) {
              errorEl.textContent = res.response.error.message;
              errorEl.hidden = false;
              syncButton();
              return;
            }
            deps.toasts.show({ message: res.response.data.message, tone: "success" });
            modal.close();
            deps.onSuccess?.(res.response.data);
          })();
        }
      },
      t(locale, "action.deleteContext")
    );
    const syncButton = () => {
      submitBtn.disabled = deps.readOnlyMode || !planLoaded || matchInput.value !== contextName;
    };
    const modal = new Modal({
      title: t(locale, "dialog.deleteCtxTitle", contextName),
      width: "md",
      body: [
        ...deps.readOnlyMode ? [h("div", { className: "k8s-notice k8s-notice-warning" }, t(locale, "editor.readOnlyNotice"))] : [],
        planHost,
        h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "dialog.typeToConfirm", contextName)), matchInput),
        errorEl
      ],
      footer: [
        h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.cancel")),
        submitBtn
      ]
    });
    modal.open();
    void deps.bridge.op({
      op: "kubeconfig.planDeleteContext",
      params: { contextName }
    }).then((res) => {
      if (res.stale) return;
      clear(planHost);
      if (!res.response.ok) {
        errorEl.textContent = res.response.error.message;
        errorEl.hidden = false;
        return;
      }
      const plan = res.response.data;
      planLoaded = true;
      for (const warn of plan.warnings) {
        planHost.appendChild(h("div", { className: "k8s-notice k8s-notice-warning" }, warn));
      }
      if (plan.clusterName) {
        if (plan.canDeleteCluster) {
          planHost.appendChild(
            h(
              "label",
              { className: "k8s-checkbox-row" },
              h("input", {
                type: "checkbox",
                onChange: (ev) => {
                  deleteCluster = ev.target.checked;
                }
              }),
              h("span", null, t(locale, "dialog.deleteCtxRemoveCluster", plan.clusterName))
            )
          );
        } else {
          planHost.appendChild(
            h("div", { className: "k8s-muted-text" }, t(locale, "dialog.deleteCtxSharedCluster", plan.clusterName, plan.clusterSharedBy.join(", ")))
          );
        }
      }
      if (plan.userName) {
        if (plan.canDeleteUser) {
          planHost.appendChild(
            h(
              "label",
              { className: "k8s-checkbox-row" },
              h("input", {
                type: "checkbox",
                onChange: (ev) => {
                  deleteUser = ev.target.checked;
                }
              }),
              h("span", null, t(locale, "dialog.deleteCtxRemoveUser", plan.userName))
            )
          );
        } else {
          planHost.appendChild(
            h("div", { className: "k8s-muted-text" }, t(locale, "dialog.deleteCtxSharedUser", plan.userName, plan.userSharedBy.join(", ")))
          );
        }
      }
      syncButton();
    });
    return modal;
  }
  function openKubeconfigManagerDialog(deps) {
    const { locale } = deps;
    const paths = [...deps.currentSources];
    const renderPathsTab = () => {
      const listHost = h("div", { className: "k8s-path-list" });
      const errorEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
      const addInput = h("input", {
        type: "text",
        className: "k8s-input k8s-mono",
        placeholder: t(locale, "kubeconfig.addPathPlaceholder"),
        attrs: { "aria-label": t(locale, "kubeconfig.addPathPlaceholder") }
      });
      const redraw = () => {
        clear(listHost);
        paths.forEach((p, idx) => {
          listHost.appendChild(
            h(
              "div",
              { className: "k8s-path-row" },
              h("span", { className: "k8s-mono k8s-path-text" }, p),
              h(
                "button",
                {
                  type: "button",
                  className: "k8s-icon-btn",
                  title: "Remove",
                  attrs: { "aria-label": `Remove ${p}` },
                  onClick: () => {
                    paths.splice(idx, 1);
                    redraw();
                  }
                },
                createIcon("trash", "", 12)
              )
            )
          );
        });
      };
      redraw();
      const addBtn = h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-xs",
          onClick: () => {
            const val = addInput.value.trim();
            if (!val) return;
            paths.push(val);
            addInput.value = "";
            redraw();
          }
        },
        t(locale, "kubeconfig.addPath")
      );
      const applyPathsBtn = h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-primary",
          onClick: () => {
            void (async () => {
              errorEl.hidden = true;
              const res = await deps.bridge.op(
                { op: "kubeconfig.setPaths", params: { paths } },
                { scope: "kubeconfig:setPaths", bindEpoch: false }
              );
              if (res.stale) return;
              if (!res.response.ok) {
                errorEl.textContent = res.response.error.message;
                errorEl.hidden = false;
                return;
              }
              deps.toasts.show({ message: `Updated kubeconfig paths (${res.response.data.paths.length}).`, tone: "success" });
              modal.close();
              deps.onChanged?.(res.response.data.identityEpoch);
            })();
          }
        },
        t(locale, "kubeconfig.savePaths")
      );
      return h(
        "div",
        { className: "k8s-kc-section" },
        h("p", { className: "k8s-modal-message" }, t(locale, "kubeconfig.pathsDesc")),
        listHost,
        h("div", { className: "k8s-form-row" }, addInput, addBtn),
        errorEl,
        h("div", { className: "k8s-kc-actions" }, applyPathsBtn)
      );
    };
    const renderMergeTab = () => {
      const errorEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
      const targetInput = h("input", {
        type: "text",
        className: "k8s-input k8s-mono",
        value: deps.currentSources[0] ?? "",
        attrs: { "aria-label": t(locale, "kubeconfig.targetPath") }
      });
      const yamlInput = h("textarea", {
        className: "k8s-editor-textarea k8s-code-pane",
        rows: 9,
        dir: "ltr",
        attrs: { "aria-label": t(locale, "kubeconfig.tabMerge"), spellcheck: "false" }
      });
      let overwrite = false;
      const overwriteBox = h("input", {
        type: "checkbox",
        onChange: (ev) => {
          overwrite = ev.target.checked;
        }
      });
      const submitBtn = h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-primary",
          disabled: deps.readOnlyMode,
          onClick: () => {
            void (async () => {
              errorEl.hidden = true;
              const text = yamlInput.value.trim();
              if (!text) {
                errorEl.textContent = "Kubeconfig YAML is required.";
                errorEl.hidden = false;
                return;
              }
              submitBtn.disabled = true;
              const staged = await stagePayloadIfLarge(deps.bridge, text);
              if (!staged.ok) {
                submitBtn.disabled = deps.readOnlyMode;
                errorEl.textContent = staged.message;
                errorEl.hidden = false;
                return;
              }
              const res = await deps.bridge.op(
                {
                  op: "kubeconfig.merge",
                  params: {
                    yaml: staged.yaml,
                    uploadId: staged.uploadId,
                    targetPath: targetInput.value.trim() || void 0,
                    overwriteConflicts: overwrite,
                    confirmed: true
                  }
                },
                { scope: "kubeconfig:merge", bindEpoch: false }
              );
              submitBtn.disabled = deps.readOnlyMode;
              if (res.stale) return;
              if (!res.response.ok) {
                errorEl.textContent = res.response.error.message;
                errorEl.hidden = false;
                return;
              }
              deps.toasts.show({ message: res.response.data.message, tone: "success" });
              modal.close();
              deps.onChanged?.(res.response.data.identityEpoch);
            })();
          }
        },
        t(locale, "kubeconfig.mergeSubmit")
      );
      return h(
        "div",
        { className: "k8s-kc-section" },
        h("p", { className: "k8s-modal-message" }, t(locale, "kubeconfig.mergeDesc")),
        ...deps.readOnlyMode ? [h("div", { className: "k8s-notice k8s-notice-warning" }, t(locale, "editor.readOnlyNotice"))] : [],
        h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "kubeconfig.targetPath")), targetInput),
        yamlInput,
        h("label", { className: "k8s-checkbox-row" }, overwriteBox, h("span", null, t(locale, "kubeconfig.overwriteConflicts"))),
        errorEl,
        h("div", { className: "k8s-kc-actions" }, submitBtn)
      );
    };
    const renderSaveTab = () => {
      const errorEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
      const targetInput = h("input", {
        type: "text",
        className: "k8s-input k8s-mono",
        placeholder: "/path/to/kubeconfig.yaml",
        attrs: { "aria-label": t(locale, "kubeconfig.targetPath") }
      });
      const yamlInput = h("textarea", {
        className: "k8s-editor-textarea k8s-code-pane",
        rows: 9,
        dir: "ltr",
        attrs: { "aria-label": t(locale, "kubeconfig.tabSave"), spellcheck: "false" }
      });
      let allowOverwrite = false;
      const overwriteBox = h("input", {
        type: "checkbox",
        onChange: (ev) => {
          allowOverwrite = ev.target.checked;
        }
      });
      const submitBtn = h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-primary",
          disabled: deps.readOnlyMode,
          onClick: () => {
            void (async () => {
              errorEl.hidden = true;
              const targetPath = targetInput.value.trim();
              const text = yamlInput.value.trim();
              if (!targetPath || !text) {
                errorEl.textContent = "Target path and kubeconfig YAML are required.";
                errorEl.hidden = false;
                return;
              }
              submitBtn.disabled = true;
              const staged = await stagePayloadIfLarge(deps.bridge, text);
              if (!staged.ok) {
                submitBtn.disabled = deps.readOnlyMode;
                errorEl.textContent = staged.message;
                errorEl.hidden = false;
                return;
              }
              const res = await deps.bridge.op(
                {
                  op: "kubeconfig.save",
                  params: {
                    yaml: staged.yaml,
                    uploadId: staged.uploadId,
                    targetPath,
                    allowOverwrite,
                    confirmed: true
                  }
                },
                { scope: "kubeconfig:save", bindEpoch: false }
              );
              submitBtn.disabled = deps.readOnlyMode;
              if (res.stale) return;
              if (!res.response.ok) {
                errorEl.textContent = res.response.error.message;
                errorEl.hidden = false;
                return;
              }
              deps.toasts.show({ message: res.response.data.message, tone: "success" });
              modal.close();
              deps.onChanged?.(res.response.data.identityEpoch);
            })();
          }
        },
        t(locale, "kubeconfig.saveSubmit")
      );
      return h(
        "div",
        { className: "k8s-kc-section" },
        h("p", { className: "k8s-modal-message" }, t(locale, "kubeconfig.saveDesc")),
        ...deps.readOnlyMode ? [h("div", { className: "k8s-notice k8s-notice-warning" }, t(locale, "editor.readOnlyNotice"))] : [],
        h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "kubeconfig.targetPath")), targetInput),
        yamlInput,
        h("label", { className: "k8s-checkbox-row" }, overwriteBox, h("span", null, t(locale, "kubeconfig.allowOverwrite"))),
        errorEl,
        h("div", { className: "k8s-kc-actions" }, submitBtn)
      );
    };
    const tabs = new Tabs(
      [
        { id: "paths", label: t(locale, "kubeconfig.tabPaths"), render: renderPathsTab },
        { id: "merge", label: t(locale, "kubeconfig.tabMerge"), render: renderMergeTab },
        { id: "save", label: t(locale, "kubeconfig.tabSave"), render: renderSaveTab }
      ],
      "paths"
    );
    const modal = new Modal({
      title: t(locale, "kubeconfig.title"),
      width: "lg",
      body: tabs.element,
      footer: [
        h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.close"))
      ]
    });
    modal.open();
    return modal;
  }

  // src/panel/views/clusters-explorer.ts
  var SPLIT_RATIO_STORAGE_KEY = "ui.splitRatio";
  function mapDtoIcon(icon) {
    return icon;
  }
  var ClustersExplorer = class {
    tree;
    primaryContainer;
    inspectorHost;
    inspector;
    bridge;
    orca;
    splitView;
    toasts;
    announcer;
    getLocale;
    onSettingsSynced;
    onBootstrapSynced;
    warningsHost;
    dtoById = /* @__PURE__ */ new Map();
    parentById = /* @__PURE__ */ new Map();
    loadedNodeIds = /* @__PURE__ */ new Set();
    rootDtos = [];
    lastBootstrap = null;
    selectedNodeId = null;
    currentInfo = null;
    warningsDismissed = false;
    readOnlyMode = false;
    switchModal = null;
    activeDialog = null;
    constructor(options) {
      this.bridge = options.bridge;
      this.orca = options.orca;
      this.splitView = options.splitView;
      this.toasts = options.toasts;
      this.announcer = options.announcer;
      this.getLocale = options.getLocale;
      this.onSettingsSynced = options.onSettingsSynced;
      this.onBootstrapSynced = options.onBootstrapSynced;
      this.warningsHost = h("div", { className: "k8s-warning-host", hidden: true });
      this.inspector = new InspectorPane({
        bridge: this.bridge,
        toasts: this.toasts,
        getLocale: this.getLocale,
        onRefreshBranch: (nodeId) => {
          void this.refreshBranch(nodeId);
        },
        onCopyNodeName: (dto) => this.copyNodeName(dto),
        onMutationApplied: (dto) => {
          this.refreshParentOrBranch(dto);
        }
      });
      this.inspectorHost = h("div", { className: "k8s-pane-scroll" }, this.inspector.element);
      const locale = this.getLocale();
      this.tree = new Tree({
        ariaLabel: t(locale, "tree.ariaLabel"),
        emptyLabel: t(locale, "tree.empty"),
        onSelect: (node) => {
          this.selectedNodeId = node.id;
          const dto = this.dtoById.get(node.id);
          this.announcer.announce(node.label);
          if (dto?.kind === "load-more") {
            void this.handleLoadMore(dto);
            return;
          }
          if (dto) {
            this.splitView.setActivePane("secondary");
            if (dto.kind === "data-key") {
              void this.showNodeInfo(dto).then(() => this.inspector.openConfigKey(dto));
            } else {
              void this.showNodeInfo(dto);
            }
          }
        },
        onActivate: (node) => {
          const dto = this.dtoById.get(node.id);
          if (dto?.kind === "load-more") {
            void this.handleLoadMore(dto);
          } else if (dto?.kind === "data-key") {
            this.splitView.setActivePane("secondary");
            void this.inspector.openConfigKey(dto);
          } else if (dto) {
            this.splitView.setActivePane("secondary");
            void this.showNodeInfo(dto);
          }
        },
        onToggleExpand: (node, expanded) => {
          const dto = this.dtoById.get(node.id);
          if (dto) {
            dto.expanded = expanded;
          }
          if (!expanded) return;
          if (!dto || !dto.expandable) return;
          if (this.loadedNodeIds.has(dto.id)) return;
          if (dto.children && dto.children.length > 0) {
            this.loadedNodeIds.add(dto.id);
            return;
          }
          void this.loadBranch(dto, false);
        },
        getContextActions: (node) => {
          const dto = this.dtoById.get(node.id);
          return dto ? this.buildActions(dto, "context") : [];
        }
      });
      const explorerHeader = h(
        "div",
        { className: "k8s-pane-header" },
        h("span", null, t(locale, "app.clusters")),
        h(
          "div",
          { className: "k8s-pane-header-actions" },
          h(
            "button",
            {
              type: "button",
              className: "k8s-icon-btn",
              title: t(locale, "toolbar.refreshExplorer"),
              attrs: { "aria-label": t(locale, "toolbar.refreshExplorer") },
              onClick: () => {
                void this.refreshExplorer(true);
              }
            },
            createIcon("refresh", "", 13)
          ),
          h(
            "button",
            {
              type: "button",
              className: "k8s-icon-btn",
              title: t(locale, "toolbar.collapseAll"),
              attrs: { "aria-label": t(locale, "toolbar.collapseAll") },
              onClick: () => this.collapseAll()
            },
            createIcon("collapse", "", 13)
          )
        )
      );
      this.primaryContainer = h(
        "div",
        { className: "k8s-explorer-pane" },
        explorerHeader,
        this.warningsHost,
        h("div", { className: "k8s-pane-scroll" }, this.tree.element)
      );
      this.renderEmptyInspector();
      void this.restoreSplitRatio();
    }
    async restoreSplitRatio() {
      if (!this.orca?.storage?.get) return;
      try {
        const saved = await this.orca.storage.get(SPLIT_RATIO_STORAGE_KEY);
        if (typeof saved === "number" && Number.isFinite(saved) && saved >= 0.18 && saved <= 0.72) {
          this.splitView.setRatio(saved);
        }
      } catch {
      }
    }
    persistSplitRatio(ratio) {
      if (!this.orca?.storage?.set) return;
      void this.orca.storage.set(SPLIT_RATIO_STORAGE_KEY, ratio).catch(() => {
      });
    }
    collapseAll() {
      const clearDtoExpanded = (list) => {
        for (const item of list) {
          item.expanded = false;
          if (item.children) clearDtoExpanded(item.children);
        }
      };
      clearDtoExpanded(this.rootDtos);
      this.tree.collapseAll();
    }
    async refreshExplorer(forceReload = false) {
      const locale = this.getLocale();
      if (forceReload) {
        this.loadedNodeIds.clear();
        this.warningsDismissed = false;
      }
      const result = await this.bridge.bootstrap({ forceReload });
      if (result.stale) return;
      if (!result.response.ok) {
        this.rootDtos = [];
        this.syncTreeFromDtos();
        this.inspector.showBootstrapError(result.response.error.message, () => {
          void this.refreshExplorer(true);
        });
        return;
      }
      const payload = result.response.data;
      this.lastBootstrap = payload;
      this.setReadOnlyMode(payload.settings.readOnlyMode);
      this.onSettingsSynced?.(payload.settings);
      this.onBootstrapSynced?.(payload);
      if (forceReload) {
        this.loadedNodeIds.clear();
        this.tree.collapseAll();
      }
      this.renderWarnings(payload.kubeconfigWarnings, payload.warnings);
      this.rootDtos = this.deriveRootDtos(payload);
      this.syncTreeFromDtos();
      if (forceReload) {
        this.toasts.show({ message: t(locale, "app.refreshed"), tone: "info", durationMs: 2200 });
      }
      if (this.selectedNodeId && this.dtoById.has(this.selectedNodeId)) {
        const selectedDto = this.dtoById.get(this.selectedNodeId);
        if (selectedDto) {
          void this.showNodeInfo(selectedDto);
          return;
        }
      }
      this.renderEmptyInspector();
    }
    async refreshBranch(nodeId) {
      const dto = this.dtoById.get(nodeId);
      if (!dto || !dto.expandable) return;
      this.tree.setExpanded(dto.id, true, false);
      await this.loadBranch(dto, true);
    }
    async clearCache() {
      const locale = this.getLocale();
      const res = await this.bridge.op({
        op: "clusters.clearCache"
      });
      if (!res.stale && res.response.ok) {
        this.toasts.show({
          message: t(locale, "app.cacheCleared", res.response.data.invalidated),
          tone: "info"
        });
      }
      await this.refreshExplorer(true);
    }
    openSwitchContextModal() {
      const locale = this.getLocale();
      const contexts = this.lastBootstrap?.contexts ?? [];
      if (contexts.length === 0) {
        this.toasts.show({ message: t(locale, "app.noOtherContexts"), tone: "warning" });
        return;
      }
      this.switchModal?.close();
      const listEl = h(
        "div",
        { className: "k8s-context-list" },
        ...contexts.map(
          (ctx) => h(
            "button",
            {
              type: "button",
              className: ctx.isCurrent ? "k8s-btn is-active k8s-context-choice" : "k8s-btn k8s-context-choice",
              onClick: () => {
                this.switchModal?.close();
                void this.selectContext(ctx.name);
              }
            },
            createIcon("cluster", ctx.isCurrent ? "k8s-tone-ready" : "k8s-tone-muted", 14),
            h("span", { className: "k8s-context-choice-name" }, ctx.name),
            ctx.isCurrent ? h("span", { className: "k8s-badge k8s-badge-ready" }, t(locale, "tree.activeBadge")) : null
          )
        )
      );
      const modal = new Modal({
        title: t(locale, "app.switchContextPrompt"),
        width: "sm",
        body: listEl,
        footer: [
          h(
            "button",
            {
              type: "button",
              className: "k8s-btn",
              onClick: () => modal.close()
            },
            t(locale, "app.dismiss")
          )
        ]
      });
      this.switchModal = modal;
      modal.open();
    }
    async selectContext(contextName) {
      const locale = this.getLocale();
      const res = await this.bridge.op(
        {
          op: "clusters.selectContext",
          params: { context: contextName }
        },
        { scope: "selectContext", bindEpoch: false }
      );
      if (res.stale) return;
      if (!res.response.ok) {
        this.toasts.show({
          message: res.response.error.message,
          tone: "error"
        });
        return;
      }
      this.loadedNodeIds.clear();
      this.tree.collapseAll();
      if (res.response.identityEpoch) {
        this.bridge.resetBoundary(res.response.identityEpoch);
      }
      this.toasts.show({
        message: t(locale, "app.contextSwitched", contextName),
        tone: "success"
      });
      await this.refreshExplorer(false);
    }
    handleCommandEvent(commandId, readOnlyMode) {
      const locale = this.getLocale();
      if (commandId === COMMAND_IDS.refresh || commandId === COMMAND_IDS.clearCache) {
        void this.refreshExplorer(true);
      } else if (commandId === COMMAND_IDS.switchContext) {
        this.openSwitchContextModal();
      } else if (commandId === COMMAND_IDS.toggleReadOnly) {
        this.toasts.show({
          message: readOnlyMode ? t(locale, "app.readOnlyEnabled") : t(locale, "app.readOnlyDisabled"),
          tone: "info"
        });
      }
    }
    setReadOnlyMode(readOnly) {
      if (this.readOnlyMode === readOnly) return;
      this.readOnlyMode = readOnly;
      this.inspector.setReadOnlyMode(readOnly);
      if (this.rootDtos.length > 0) {
        this.syncTreeFromDtos();
      }
    }
    getActiveContext() {
      return this.lastBootstrap?.activeContext ?? "";
    }
    openCreateDialog() {
      const context = this.getActiveContext();
      if (!context) {
        this.toasts.show({ message: t(this.getLocale(), "app.noContextsTitle"), tone: "warning" });
        return;
      }
      this.activeDialog?.close();
      this.activeDialog = openCreateResourceDialog({
        bridge: this.bridge,
        toasts: this.toasts,
        locale: this.getLocale(),
        context,
        namespace: this.lastBootstrap?.activeNamespace,
        readOnlyMode: this.readOnlyMode,
        onSuccess: () => {
          void this.refreshExplorer(true);
        }
      });
    }
    openMultiDocModal(initialOperation = "apply") {
      const context = this.getActiveContext();
      if (!context) {
        this.toasts.show({ message: t(this.getLocale(), "app.noContextsTitle"), tone: "warning" });
        return;
      }
      this.activeDialog?.close();
      this.activeDialog = openMultiDocDialog({
        bridge: this.bridge,
        toasts: this.toasts,
        locale: this.getLocale(),
        context,
        readOnlyMode: this.readOnlyMode,
        initialOperation,
        onSuccess: () => {
          void this.refreshExplorer(true);
        }
      });
    }
    openKubeconfigManager() {
      this.activeDialog?.close();
      this.activeDialog = openKubeconfigManagerDialog({
        bridge: this.bridge,
        toasts: this.toasts,
        locale: this.getLocale(),
        readOnlyMode: this.readOnlyMode,
        currentSources: this.lastBootstrap?.kubeconfigSources ?? [],
        onChanged: (nextEpoch) => {
          this.loadedNodeIds.clear();
          this.tree.collapseAll();
          if (nextEpoch) {
            this.bridge.resetBoundary(nextEpoch);
          }
          void this.refreshExplorer(true);
        }
      });
    }
    async useContext(contextName) {
      const locale = this.getLocale();
      if (this.readOnlyMode) {
        this.toasts.show({ message: t(locale, "editor.readOnlyNotice"), tone: "warning" });
        return;
      }
      const res = await this.bridge.op(
        {
          op: "kubeconfig.useContext",
          params: { contextName }
        },
        { scope: "kubeconfig:useContext", bindEpoch: false }
      );
      if (res.stale) return;
      if (!res.response.ok) {
        this.toasts.show({ message: res.response.error.message, tone: "error" });
        return;
      }
      this.loadedNodeIds.clear();
      this.tree.collapseAll();
      if (res.response.data.identityEpoch) {
        this.bridge.resetBoundary(res.response.data.identityEpoch);
      }
      this.toasts.show({ message: t(locale, "app.contextSwitched", contextName), tone: "success" });
      await this.refreshExplorer(false);
    }
    /**
     * Switches the active namespace for `contextName` via `kubeconfig.useNamespace`.
     * When changed, clears stale rows/cursors/watches, resets epoch, refreshes root,
     * and reopens previously open built-in lists (groups & subgroups) in their exact order.
     */
    async useNamespace(contextName, namespace) {
      const locale = this.getLocale();
      if (this.readOnlyMode) {
        this.toasts.show({ message: t(locale, "editor.readOnlyNotice"), tone: "warning" });
        return;
      }
      const openBuiltinIds = [];
      const collectOpenBuiltins = (nodes) => {
        if (!nodes) return;
        for (const n of nodes) {
          const isOpen = this.tree.isExpanded(n.id) || Boolean(n.expanded);
          if (isOpen && (n.kind === "group" || n.kind === "subgroup") && n.context === contextName) {
            openBuiltinIds.push(n.id);
          }
          if (isOpen && n.children) {
            collectOpenBuiltins(n.children);
          }
        }
      };
      collectOpenBuiltins(this.rootDtos);
      const res = await this.bridge.op(
        {
          op: "kubeconfig.useNamespace",
          context: contextName,
          params: { context: contextName, namespace }
        },
        { scope: "kubeconfig:useNamespace", bindEpoch: false }
      );
      if (res.stale) return;
      if (!res.response.ok) {
        this.toasts.show({ message: res.response.error.message, tone: "error" });
        return;
      }
      if (res.response.data.noOp) {
        this.toasts.show({
          message: t(locale, "kubeconfig.namespaceUnchanged", namespace),
          tone: "info"
        });
        return;
      }
      this.loadedNodeIds.clear();
      this.tree.collapseAll();
      if (res.response.data.identityEpoch) {
        this.bridge.resetBoundary(res.response.data.identityEpoch);
      }
      await this.refreshExplorer(false);
      for (const branchId of openBuiltinIds) {
        const targetDto = this.dtoById.get(branchId);
        if (targetDto && targetDto.expandable) {
          this.tree.setExpanded(targetDto.id, true, false);
          await this.loadBranch(targetDto, true);
        }
      }
      this.toasts.show({
        message: t(locale, "kubeconfig.namespaceSwitched", namespace),
        tone: "success"
      });
    }
    dispose() {
      this.switchModal?.close();
      this.switchModal = null;
      this.activeDialog?.close();
      this.activeDialog = null;
      this.inspector.dispose();
      this.tree.dispose();
    }
    refreshParentOrBranch(dto) {
      const parentId = this.parentById.get(dto.id);
      if (parentId && this.dtoById.has(parentId)) {
        const parent = this.dtoById.get(parentId);
        if (parent.expandable) {
          void this.refreshBranch(parent.id);
          return;
        }
      }
      if (dto.expandable) {
        void this.refreshBranch(dto.id);
      }
    }
    deriveRootDtos(payload) {
      if (payload.rootNodes && payload.rootNodes.length > 0) {
        return structuredClone(payload.rootNodes);
      }
      if (payload.contexts.length === 0) {
        return [];
      }
      return payload.contexts.map((ctx) => {
        const effectiveNs = ctx.namespace ?? "default";
        return {
          id: `context:${ctx.name}`,
          kind: "context",
          label: ctx.name,
          copyValue: ctx.name,
          description: ctx.isCurrent ? effectiveNs : void 0,
          tooltip: ctx.server ? `${ctx.name}
${ctx.server}` : ctx.name,
          icon: "cluster",
          tone: ctx.isCurrent ? "ready" : "muted",
          expandable: ctx.isCurrent,
          expanded: ctx.isCurrent,
          context: ctx.name,
          namespace: effectiveNs,
          resource: { kind: "Context", name: ctx.name, namespace: effectiveNs },
          actions: ctx.isCurrent ? ["refresh-branch", "cluster-info", "show-events", "follow-events", "explain", "deleteContext", "copy-name", "show-info"] : ["useContext", "deleteContext", "copy-name", "show-info"],
          children: ctx.isCurrent ? EXPLORER_GROUP_SPECS.map((g) => ({
            id: `${ctx.name}:group:${g.key}`,
            kind: "group",
            label: g.label,
            copyValue: g.label,
            icon: g.icon,
            expandable: true,
            expanded: false,
            context: ctx.name,
            namespace: effectiveNs,
            resource: { groupKey: g.key, name: g.label },
            actions: g.key === "namespaces" || g.key === "nodes" || g.key === "custom-resources" ? ["refresh-branch", "get", "add-watch", "show-info"] : ["refresh-branch", "show-info"]
          })) : void 0
        };
      });
    }
    renderWarnings(structured, fallbackMessages) {
      clear(this.warningsHost);
      if (this.warningsDismissed) {
        this.warningsHost.hidden = true;
        return;
      }
      const messages = structured && structured.length > 0 ? structured.map((w) => w.message) : fallbackMessages ?? [];
      if (messages.length === 0) {
        this.warningsHost.hidden = true;
        return;
      }
      const locale = this.getLocale();
      this.warningsHost.hidden = false;
      this.warningsHost.appendChild(
        h(
          "div",
          { className: "k8s-warning-banner", role: "status" },
          h(
            "div",
            { className: "k8s-warning-banner-header" },
            h(
              "span",
              { className: "k8s-warning-banner-title" },
              createIcon("status-warning", "k8s-tone-warning", 13),
              t(locale, "warning.bannerTitle", messages.length)
            ),
            h(
              "button",
              {
                type: "button",
                className: "k8s-icon-btn",
                title: t(locale, "app.dismiss"),
                attrs: { "aria-label": t(locale, "app.dismiss") },
                onClick: () => {
                  this.warningsDismissed = true;
                  this.warningsHost.hidden = true;
                }
              },
              createIcon("close", "", 12)
            )
          ),
          h(
            "ul",
            { className: "k8s-warning-list" },
            ...messages.slice(0, 3).map((msg) => h("li", null, msg))
          )
        )
      );
    }
    purgeDescendants(parent) {
      const walk = (children) => {
        if (!children) return;
        for (const child of children) {
          this.loadedNodeIds.delete(child.id);
          this.tree.setExpanded(child.id, false, false);
          child.expanded = false;
          walk(child.children);
        }
      };
      walk(parent.children);
    }
    async loadBranch(dto, forceRefresh) {
      const locale = this.getLocale();
      dto.state = "loading";
      dto.stateMessage = t(locale, "tree.loading");
      this.syncTreeFromDtos();
      const result = await this.bridge.op(
        {
          op: "clusters.getChildren",
          context: dto.context,
          namespace: dto.namespace,
          params: {
            nodeId: dto.id,
            nodeKind: dto.kind,
            context: dto.context,
            namespace: dto.namespace,
            resource: dto.resource,
            forceRefresh
          }
        },
        { scope: `branch:${dto.id}` }
      );
      if (result.stale) {
        return;
      }
      if (!result.response.ok) {
        this.purgeDescendants(dto);
        dto.state = "failed";
        dto.stateMessage = result.response.error.message;
        dto.children = [];
        this.syncTreeFromDtos();
        this.toasts.show({
          message: t(locale, "toast.loadFailed", dto.label, result.response.error.message),
          tone: "error"
        });
        return;
      }
      const branch = result.response.data;
      this.purgeDescendants(dto);
      dto.children = branch.nodes;
      dto.expanded = true;
      this.loadedNodeIds.add(dto.id);
      if (branch.nodes.length === 0) {
        dto.state = "empty";
        dto.stateMessage = branch.warning ?? t(locale, "tree.noItems");
      } else if (branch.stale) {
        dto.state = "stale";
        dto.stateMessage = branch.warning;
      } else {
        dto.state = "idle";
        dto.stateMessage = void 0;
      }
      if (branch.truncated) {
        this.toasts.show({
          message: branch.warning ?? t(locale, "toast.branchTruncated"),
          tone: "warning"
        });
      }
      this.syncTreeFromDtos();
    }
    async handleLoadMore(loadMoreDto) {
      const locale = this.getLocale();
      const parentId = this.parentById.get(loadMoreDto.id);
      const parentDto = parentId ? this.dtoById.get(parentId) : void 0;
      if (!parentDto || !loadMoreDto.cursor) {
        return;
      }
      loadMoreDto.state = "loading";
      this.syncTreeFromDtos();
      const result = await this.bridge.op(
        {
          op: "clusters.getChildren",
          context: loadMoreDto.context,
          namespace: loadMoreDto.namespace,
          params: {
            nodeId: loadMoreDto.id,
            nodeKind: "load-more",
            context: loadMoreDto.context,
            namespace: loadMoreDto.namespace,
            resource: loadMoreDto.resource,
            cursor: loadMoreDto.cursor,
            forceRefresh: true
          }
        },
        { scope: `load-more:${parentDto.id}` }
      );
      if (result.stale) return;
      if (!result.response.ok) {
        loadMoreDto.state = "failed";
        loadMoreDto.stateMessage = result.response.error.message;
        this.syncTreeFromDtos();
        this.toasts.show({
          message: t(locale, "toast.loadFailed", parentDto.label, result.response.error.message),
          tone: "error"
        });
        return;
      }
      const existing = (parentDto.children ?? []).filter((child) => child.id !== loadMoreDto.id);
      const seenIds = new Set(existing.map((c) => c.id));
      const appended = result.response.data.nodes.filter((n) => !seenIds.has(n.id));
      parentDto.children = [...existing, ...appended];
      this.syncTreeFromDtos();
    }
    async showNodeInfo(dto) {
      const locale = this.getLocale();
      const result = await this.bridge.op(
        {
          op: "clusters.getNodeInfo",
          context: dto.context,
          namespace: dto.namespace,
          params: {
            nodeId: dto.id,
            nodeKind: dto.kind,
            context: dto.context,
            namespace: dto.namespace,
            resource: dto.resource
          }
        },
        { scope: "node-info" }
      );
      if (result.stale) return;
      if (result.response.ok) {
        this.currentInfo = result.response.data;
        this.renderNodeInfo(this.currentInfo, dto);
      } else {
        this.renderNodeInfo(
          {
            nodeId: dto.id,
            nodeKind: dto.kind,
            title: dto.label,
            subtitle: dto.kind,
            fields: [
              { label: t(locale, "info.fieldContext"), value: dto.context, mono: true },
              ...dto.namespace ? [{ label: t(locale, "info.fieldNamespace"), value: dto.namespace, mono: true }] : []
            ],
            warnings: [result.response.error.message]
          },
          dto
        );
      }
    }
    renderEmptyInspector() {
      const hasContexts = (this.lastBootstrap?.contexts.length ?? 0) > 0;
      this.inspector.showEmpty(hasContexts);
    }
    renderNodeInfo(info, dto) {
      this.inspector.showInfo(info, dto);
    }
    copyNodeName(dto) {
      const locale = this.getLocale();
      const target = dto.copyValue || dto.label;
      const ok = copyTextSync(target);
      this.toasts.show({
        message: ok ? t(locale, "toast.copied", target) : t(locale, "toast.copyFailed"),
        tone: ok ? "success" : "warning"
      });
    }
    buildActions(dto, surface) {
      const locale = this.getLocale();
      const out = [];
      const openInspector = (fn) => {
        this.splitView.setActivePane("secondary");
        fn();
      };
      for (const actionId of dto.actions) {
        if (actionId === "refresh-branch") {
          if (!dto.expandable) continue;
          out.push({
            id: "refresh-branch",
            label: t(locale, "action.refreshBranch"),
            icon: "refresh",
            onSelect: () => {
              void this.refreshBranch(dto.id);
            }
          });
        } else if (actionId === "load") {
          if (surface === "inline") continue;
          out.push({
            id: "load",
            label: t(locale, "action.load"),
            icon: "file",
            onSelect: () => openInspector(() => void this.inspector.openLoad(dto))
          });
        } else if (actionId === "get") {
          if (surface === "inline") continue;
          out.push({
            id: "get",
            label: t(locale, "action.get"),
            icon: "table",
            onSelect: () => openInspector(() => void this.inspector.openGet(dto))
          });
        } else if (actionId === "describe") {
          if (surface === "inline") continue;
          out.push({
            id: "describe",
            label: t(locale, "action.describe"),
            icon: "info",
            onSelect: () => openInspector(() => void this.inspector.openDescribe(dto))
          });
        } else if (actionId === "load-config-key") {
          out.push({
            id: "load-config-key",
            label: t(locale, "action.loadConfigKey"),
            icon: dto.resource?.kind === "Secret" ? "secret" : "config",
            onSelect: () => openInspector(() => void this.inspector.openConfigKey(dto))
          });
        } else if (actionId === "logs") {
          if (surface === "inline" && dto.kind !== "pod") continue;
          out.push({
            id: "logs",
            label: t(locale, "action.logs"),
            icon: "logs",
            onSelect: () => openInspector(() => void this.inspector.openLogs(dto))
          });
        } else if (actionId === "show-events") {
          if (surface === "inline") continue;
          out.push({
            id: "show-events",
            label: t(locale, "action.showEvents"),
            icon: "events",
            onSelect: () => openInspector(() => void this.inspector.openEvents(dto, false))
          });
        } else if (actionId === "follow-events") {
          if (surface === "inline") continue;
          out.push({
            id: "follow-events",
            label: t(locale, "action.followEvents"),
            icon: "events",
            onSelect: () => openInspector(() => void this.inspector.openEvents(dto, true))
          });
        } else if (actionId === "explain") {
          if (surface === "inline") continue;
          out.push({
            id: "explain",
            label: t(locale, "action.explain"),
            icon: "book",
            onSelect: () => {
              const initial = (dto.resource?.kind ?? "pod").toLowerCase();
              openInspector(
                () => void this.inspector.openExplain(dto.context, initial === "context" ? "pod.spec" : initial)
              );
            }
          });
        } else if (actionId === "cluster-info") {
          if (surface === "inline") continue;
          out.push({
            id: "cluster-info",
            label: t(locale, "action.clusterInfo"),
            icon: "cluster",
            onSelect: () => openInspector(() => void this.inspector.openClusterInfo(dto.context))
          });
        } else if (actionId === "add-watch") {
          if (surface === "inline") continue;
          out.push({
            id: "add-watch",
            label: t(locale, "action.addWatch"),
            icon: "watch",
            onSelect: () => openInspector(() => void this.inspector.addWatch(dto))
          });
        } else if (actionId === "diff") {
          if (surface === "inline") continue;
          out.push({
            id: "diff",
            label: t(locale, "action.diff"),
            icon: "diff",
            onSelect: () => openInspector(() => void this.inspector.openDiff(dto))
          });
        } else if (actionId === "apply") {
          if (surface === "inline") continue;
          out.push({
            id: "apply",
            label: t(locale, "action.apply"),
            icon: "edit",
            disabled: this.readOnlyMode,
            onSelect: () => openInspector(() => void this.inspector.openEditDraft(dto))
          });
        } else if (actionId === "scale") {
          if (surface === "inline") continue;
          out.push({
            id: "scale",
            label: t(locale, "action.scale"),
            icon: "scale",
            disabled: this.readOnlyMode,
            onSelect: () => {
              this.activeDialog?.close();
              this.activeDialog = openScaleDialog({
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                node: dto,
                onSuccess: () => this.refreshParentOrBranch(dto)
              });
            }
          });
        } else if (actionId === "expose") {
          if (surface === "inline") continue;
          out.push({
            id: "expose",
            label: t(locale, "action.expose"),
            icon: "service",
            disabled: this.readOnlyMode,
            onSelect: () => {
              this.activeDialog?.close();
              this.activeDialog = openExposeDialog({
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                node: dto,
                onSuccess: () => {
                  const svcSub = `${dto.context}:subgroup:services`;
                  if (this.dtoById.has(svcSub)) void this.refreshBranch(svcSub);
                }
              });
            }
          });
        } else if (actionId === "runCronJobNow") {
          if (surface === "inline") continue;
          out.push({
            id: "runCronJobNow",
            label: t(locale, "action.runCronJobNow"),
            icon: "play",
            disabled: this.readOnlyMode,
            onSelect: () => {
              this.activeDialog?.close();
              this.activeDialog = openRunCronJobDialog({
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                node: dto,
                onSuccess: () => {
                  const jobsSub = `${dto.context}:subgroup:jobs`;
                  if (this.dtoById.has(jobsSub)) void this.refreshBranch(jobsSub);
                }
              });
            }
          });
        } else if (actionId === "addKey") {
          if (surface === "inline") continue;
          out.push({
            id: "addKey",
            label: t(locale, "action.addKey"),
            icon: "plus",
            disabled: this.readOnlyMode,
            onSelect: () => {
              this.activeDialog?.close();
              this.activeDialog = openAddKeyDialog({
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                node: dto,
                onSuccess: () => {
                  if (dto.expandable) void this.refreshBranch(dto.id);
                }
              });
            }
          });
        } else if (actionId === "deleteKey") {
          if (surface === "inline") continue;
          out.push({
            id: "deleteKey",
            label: t(locale, "action.deleteKey"),
            icon: "trash",
            danger: true,
            disabled: this.readOnlyMode,
            onSelect: () => {
              void openDeleteKeyDialog({
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                node: dto,
                onSuccess: () => this.refreshParentOrBranch(dto)
              });
            }
          });
        } else if (actionId === "delete") {
          if (surface === "inline") continue;
          out.push({
            id: "delete",
            label: t(locale, "action.delete"),
            icon: "trash",
            danger: true,
            disabled: this.readOnlyMode,
            onSelect: () => {
              void openDeleteResourceDialog({
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                node: dto,
                deleteNow: false,
                onSuccess: () => this.refreshParentOrBranch(dto)
              });
            }
          });
        } else if (actionId === "deleteNow") {
          if (surface === "inline") continue;
          out.push({
            id: "deleteNow",
            label: t(locale, "action.deleteNow"),
            icon: "zap",
            danger: true,
            disabled: this.readOnlyMode,
            onSelect: () => {
              void openDeleteResourceDialog({
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                node: dto,
                deleteNow: true,
                onSuccess: () => this.refreshParentOrBranch(dto)
              });
            }
          });
        } else if (actionId === "useContext") {
          out.push({
            id: "useContext",
            label: t(locale, "action.useContext"),
            icon: "check",
            disabled: this.readOnlyMode,
            onSelect: () => {
              void this.useContext(dto.context);
            }
          });
        } else if (actionId === "deleteContext") {
          if (surface === "inline") continue;
          out.push({
            id: "deleteContext",
            label: t(locale, "action.deleteContext"),
            icon: "trash",
            danger: true,
            disabled: this.readOnlyMode,
            onSelect: () => {
              this.activeDialog?.close();
              this.activeDialog = openDeleteContextDialog({
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                contextName: dto.context,
                onSuccess: (res) => {
                  this.loadedNodeIds.clear();
                  this.tree.collapseAll();
                  if (res.identityEpoch) this.bridge.resetBoundary(res.identityEpoch);
                  void this.refreshExplorer(false);
                }
              });
            }
          });
        } else if (actionId === "useNamespace") {
          out.push({
            id: "useNamespace",
            label: t(locale, "action.useNamespace"),
            icon: "check",
            disabled: this.readOnlyMode,
            onSelect: () => {
              void this.useNamespace(dto.context, dto.resource?.name ?? dto.copyValue);
            }
          });
        } else if (actionId === "deleteNamespace") {
          if (surface === "inline") continue;
          out.push({
            id: "deleteNamespace",
            label: t(locale, "action.deleteNamespace"),
            icon: "trash",
            danger: true,
            disabled: this.readOnlyMode,
            onSelect: () => {
              void openDeleteNamespaceDialog({
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                node: dto,
                onSuccess: () => this.refreshParentOrBranch(dto)
              });
            }
          });
        } else if (actionId === "copy-name") {
          if (!dto.copyValue) continue;
          out.push({
            id: "copy-name",
            label: t(locale, "action.copyName"),
            icon: "copy",
            onSelect: () => this.copyNodeName(dto)
          });
        } else if (actionId === "show-info") {
          if (surface === "inline" && dto.actions.includes("refresh-branch") && dto.actions.includes("copy-name")) {
            continue;
          }
          out.push({
            id: "show-info",
            label: t(locale, "action.showInfo"),
            icon: "info",
            onSelect: () => {
              this.splitView.setActivePane("secondary");
              void this.showNodeInfo(dto);
            }
          });
        } else if (actionId === "load-more") {
          out.push({
            id: "load-more",
            label: t(locale, "action.loadMore"),
            icon: "more",
            onSelect: () => {
              void this.handleLoadMore(dto);
            }
          });
        }
      }
      return out;
    }
    syncTreeFromDtos() {
      this.dtoById.clear();
      this.parentById.clear();
      const convert = (dto, parentId) => {
        this.dtoById.set(dto.id, dto);
        this.parentById.set(dto.id, parentId);
        const isCurrentlyExpanded = this.tree.isExpanded(dto.id) || Boolean(dto.expanded);
        return {
          id: dto.id,
          label: dto.kind === "load-more" ? t(this.getLocale(), "tree.loadMore") : dto.label,
          description: dto.description,
          tooltip: dto.tooltip,
          icon: mapDtoIcon(dto.icon),
          tone: dto.tone,
          expandable: dto.expandable,
          expanded: dto.expandable ? isCurrentlyExpanded : false,
          state: dto.state,
          stateMessage: dto.stateMessage,
          inlineActions: this.buildActions(dto, "inline"),
          children: dto.children ? dto.children.map((child) => convert(child, dto.id)) : void 0
        };
      };
      const treeNodes = this.rootDtos.map((dto) => convert(dto, null));
      this.tree.setNodes(treeNodes);
    }
  };

  // src/panel/main.ts
  function isRtlLocale2(locale) {
    return isRtlLocale(locale);
  }
  function applyColorScheme(scheme) {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(scheme);
  }
  function applyEditorTypography(typography) {
    const style = document.documentElement.style;
    if (typography.fontFamily) {
      style.setProperty("--k8s-code-font", typography.fontFamily);
    }
    if (typeof typography.fontSize === "number" && typography.fontSize > 0) {
      style.setProperty("--k8s-code-size", `${typography.fontSize}px`);
    }
    if (typeof typography.lineHeight === "number" && typography.lineHeight > 0) {
      style.setProperty("--k8s-code-line-height", String(typography.lineHeight));
    }
    if (typeof typography.fontLigatures === "boolean") {
      style.setProperty("--k8s-code-ligatures", typography.fontLigatures ? "normal" : "none");
    }
  }
  function applyLocaleDirection(locale) {
    document.documentElement.lang = locale || "en";
    document.documentElement.dir = isRtlLocale2(locale) ? "rtl" : "ltr";
  }
  function mountPanelApp(root, orcaApi) {
    const orca = orcaApi ?? (typeof window !== "undefined" ? window.orca : void 0);
    const bridge = new PanelBridge(orca);
    const disposables = [];
    const announcer = new LiveAnnouncer("polite");
    const toasts = new ToastManager();
    let currentSettings = { ...DEFAULT_PLUGIN_SETTINGS };
    const locale = bridge.getLocale();
    applyLocaleDirection(locale);
    if (!document.documentElement.classList.contains("light") && !document.documentElement.classList.contains("dark")) {
      const prefersLight = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: light)").matches;
      applyColorScheme(prefersLight ? "light" : "dark");
    }
    if (orca) {
      disposables.push(
        orca.on("theme", (event) => {
          applyColorScheme(event.colorScheme);
        })
      );
      disposables.push(
        orca.on("editor.typography.changed", (typography) => {
          applyEditorTypography(typography);
        })
      );
      if (orca.host.has("editor.readTypography")) {
        void orca.host.call("editor.readTypography").then((typography) => {
          if (typography) applyEditorTypography(typography);
        }).catch(() => {
        });
      }
    }
    const readOnlyBadge = h(
      "span",
      { className: "k8s-badge k8s-badge-warning", hidden: true },
      createIcon("lock", "", 11),
      t(locale, "app.readOnly")
    );
    const contextBadge = h("span", { className: "k8s-badge k8s-mono", hidden: true }, "");
    let explorerRef = null;
    const splitView = new SplitView({
      initialRatio: 0.32,
      minPrimaryPx: 180,
      minSecondaryPx: 240,
      onRatioChange: (ratio) => {
        explorerRef?.persistSplitRatio(ratio);
      }
    });
    const explorer = new ClustersExplorer({
      bridge,
      orca,
      splitView,
      toasts,
      announcer,
      getLocale: () => bridge.getLocale(),
      onSettingsSynced: (settings) => {
        currentSettings = settings;
        readOnlyBadge.hidden = !settings.readOnlyMode;
      },
      onBootstrapSynced: (payload) => {
        if (payload.activeContext) {
          contextBadge.hidden = false;
          contextBadge.textContent = payload.activeNamespace ? `${payload.activeContext} (${payload.activeNamespace})` : payload.activeContext;
        } else {
          contextBadge.hidden = true;
        }
      }
    });
    explorerRef = explorer;
    const header = h(
      "header",
      { className: "k8s-header" },
      h(
        "div",
        { className: "k8s-header-group" },
        h(
          "div",
          { className: "k8s-brand" },
          createIcon("kubernetes", "k8s-brand-icon", 16),
          h("h1", { className: "k8s-title" }, t(locale, "app.title"))
        ),
        readOnlyBadge,
        contextBadge
      ),
      h(
        "div",
        { className: "k8s-header-group" },
        h(
          "button",
          {
            type: "button",
            className: "k8s-icon-btn",
            title: t(locale, "toolbar.createResource"),
            attrs: { "aria-label": t(locale, "toolbar.createResource") },
            onClick: () => explorer.openCreateDialog()
          },
          createIcon("plus", "", 14)
        ),
        h(
          "button",
          {
            type: "button",
            className: "k8s-icon-btn",
            title: t(locale, "toolbar.multiDoc"),
            attrs: { "aria-label": t(locale, "toolbar.multiDoc") },
            onClick: () => explorer.openMultiDocModal("apply")
          },
          createIcon("upload", "", 14)
        ),
        h(
          "button",
          {
            type: "button",
            className: "k8s-icon-btn",
            title: t(locale, "toolbar.kubeconfig"),
            attrs: { "aria-label": t(locale, "toolbar.kubeconfig") },
            onClick: () => explorer.openKubeconfigManager()
          },
          createIcon("sliders", "", 14)
        ),
        h(
          "button",
          {
            type: "button",
            className: "k8s-icon-btn",
            title: t(locale, "inspector.tabWatches"),
            attrs: { "aria-label": t(locale, "inspector.tabWatches") },
            onClick: () => {
              splitView.setActivePane("secondary");
              void explorer.inspector.openWatches();
            }
          },
          createIcon("watch", "", 14)
        ),
        h(
          "button",
          {
            type: "button",
            className: "k8s-icon-btn",
            title: t(locale, "toolbar.refreshExplorer"),
            attrs: { "aria-label": t(locale, "toolbar.refreshExplorer") },
            onClick: () => {
              void explorer.refreshExplorer(true);
            }
          },
          createIcon("refresh", "", 14)
        ),
        h(
          "button",
          {
            type: "button",
            className: "k8s-icon-btn",
            title: t(locale, "toolbar.collapseAll"),
            attrs: { "aria-label": t(locale, "toolbar.collapseAll") },
            onClick: () => explorer.collapseAll()
          },
          createIcon("collapse", "", 14)
        )
      )
    );
    const mobileBackBar = h(
      "div",
      { className: "k8s-mobile-back-bar" },
      h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-xs",
          onClick: () => splitView.setActivePane("primary")
        },
        createIcon("arrow-left", "k8s-icon-rtl-flip", 12),
        t(locale, "app.backToClusters")
      )
    );
    splitView.primaryPane.appendChild(explorer.primaryContainer);
    splitView.secondaryPane.appendChild(mobileBackBar);
    splitView.secondaryPane.appendChild(explorer.inspectorHost);
    const workspace = h("main", { className: "k8s-workspace" }, splitView.element);
    clear(root);
    root.appendChild(header);
    root.appendChild(workspace);
    root.appendChild(toasts.element);
    root.appendChild(announcer.element);
    disposables.push(
      bridge.onEvent("k8s:settings", ({ settings }) => {
        currentSettings = settings;
        readOnlyBadge.hidden = !settings.readOnlyMode;
        explorer.setReadOnlyMode(settings.readOnlyMode);
        explorer.inspector.syncWatchSetting(settings.enableWatchStream);
      })
    );
    disposables.push(
      bridge.onEvent("k8s:status", (status) => {
        readOnlyBadge.hidden = !status.readOnlyMode;
        explorer.setReadOnlyMode(status.readOnlyMode);
        if (status.activeContext) {
          contextBadge.hidden = false;
          contextBadge.textContent = status.activeNamespace ? `${status.activeContext} (${status.activeNamespace})` : status.activeContext;
        } else {
          contextBadge.hidden = true;
        }
      })
    );
    disposables.push(
      bridge.onEvent("k8s:command", ({ commandId }) => {
        explorer.handleCommandEvent(commandId, currentSettings.readOnlyMode);
      })
    );
    const refresh = (forceReload = false) => explorer.refreshExplorer(forceReload);
    if (bridge.isConnectedToHost()) {
      void refresh(false);
    }
    return {
      bridge,
      explorer,
      inspector: explorer.inspector,
      tree: explorer.tree,
      splitView,
      toasts,
      refresh,
      dispose: () => {
        explorer.dispose();
        splitView.dispose();
        toasts.clearAll();
        announcer.dispose();
        for (const disposable of disposables.splice(0)) {
          disposable.dispose();
        }
      }
    };
  }
  if (typeof document !== "undefined") {
    const mount = () => {
      const appEl = document.getElementById("app");
      if (appEl && !appEl.dataset.mounted) {
        appEl.dataset.mounted = "true";
        mountPanelApp(appEl);
      }
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", mount, { once: true });
    } else {
      mount();
    }
  }
})();
