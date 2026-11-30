"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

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
  var PHASE4_OPS = Object.freeze([
    "terminal.start",
    "terminal.input",
    "terminal.resize",
    "terminal.reattach",
    "terminal.list",
    "terminal.close",
    "exec.run",
    "portforward.inspectTarget",
    "portforward.start",
    "portforward.list",
    "portforward.stop",
    "dashboard.start",
    "dashboard.status",
    "dashboard.stop"
  ]);
  var PHASE5_OPS = Object.freeze([
    "helm.repos.list",
    "helm.repos.getChildren",
    "helm.repos.refresh",
    "helm.version",
    "helm.inspectChart",
    "helm.fetchValues",
    "helm.dependencies",
    "helm.template",
    "helm.templatePreview",
    "helm.lint",
    "helm.dryRun",
    "helm.fetch",
    "helm.depUp",
    "helm.create",
    "helm.package",
    "helm.insertDependency",
    "helm.convertToTemplate",
    "helm.parameterise",
    "helm.release.get",
    "helm.release.install",
    "helm.release.rollback",
    "helm.release.uninstall",
    "minikube.status",
    "minikube.start",
    "minikube.stop"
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
    "kubeconfig.namespaceUnchanged": 'Namespace "{0}" is already selected.',
    "toolbar.portForwards": "Port Forward Sessions",
    "toolbar.dashboard": "Kubernetes Dashboard",
    "action.terminal": "Terminal",
    "action.exec": "Exec",
    "action.portForward": "Port Forward",
    "action.showPortForwards": "Show Port Forward Sessions",
    "action.dashboard": "Dashboard",
    "inspector.tabTerminal": "Terminal",
    "inspector.tabPortForwards": "Port Forwards",
    "terminal.empty": "No active terminal sessions. Open Terminal on a Pod to start an interactive container shell.",
    "terminal.container": "Container",
    "terminal.shell": "Shell",
    "terminal.connect": "Start Terminal",
    "terminal.newSession": "New Terminal",
    "terminal.terminate": "Terminate",
    "terminal.clear": "Clear",
    "terminal.statusConnecting": "Connecting",
    "terminal.statusConnected": "Connected",
    "terminal.statusClosed": "Closed",
    "terminal.statusError": "Error",
    "terminal.exitedWithCode": "Process exited with code {0}.",
    "terminal.reattached": "Reattached to active terminal session ({0}).",
    "terminal.readOnlyNotice": "Read-Only Mode is active. Starting interactive terminals is disabled.",
    "terminal.terminated": "Terminal session terminated.",
    "exec.title": 'Exec in Pod "{0}"',
    "exec.container": "Container",
    "exec.commandLabel": "Command Arguments (space-separated or one per line, zero shell interpolation)",
    "exec.commandPlaceholder": "ls -la /app",
    "exec.argsPreview": "Exact argv:",
    "exec.timeoutLabel": "Timeout (ms)",
    "exec.run": "Run Exec",
    "exec.running": "Running...",
    "exec.exitCode": "Exit Code: {0}",
    "exec.stdout": "stdout",
    "exec.stderr": "stderr",
    "exec.emptyOutput": "(empty)",
    "exec.readOnlyNotice": "Read-Only Mode is active. Container Exec is disabled.",
    "exec.commandRequired": "Enter at least one command argument.",
    "pf.title": 'Port Forward: {0} "{1}"',
    "pf.inspecting": "Inspecting declared ports...",
    "pf.remotePort": "Remote Port (1-65535)",
    "pf.localPort": "Local Port on 127.0.0.1 (optional, blank = auto)",
    "pf.localPortPlaceholder": "Auto (ephemeral 127.0.0.1 port)",
    "pf.backendPod": "Backend Pod (required)",
    "pf.selectBackendPod": "Select a backend Pod...",
    "pf.noDeclaredPorts": "No declared TCP ports found. Enter a remote port manually.",
    "pf.noBackendPods": "No matching backend Pods found for this Deployment.",
    "pf.start": "Start Port Forward",
    "pf.started": "Forwarding 127.0.0.1:{0} -> {1}:{2}.",
    "pf.stopped": "Stopped port forward on 127.0.0.1:{0}.",
    "pf.empty": "No active port forwards. Right-click a Pod, Service, or Deployment and select Port Forward.",
    "pf.colTarget": "Target",
    "pf.colAddress": "Loopback Address",
    "pf.colTraffic": "Connections / Bytes",
    "pf.colStatus": "Status",
    "pf.copyUrl": "Copy URL",
    "pf.openExternal": "Open",
    "pf.stop": "Stop",
    "pf.statusActive": "Active",
    "pf.statusError": "Error",
    "pf.statusStopped": "Stopped",
    "pf.browserOpenUnavailable": "External browser launch is unavailable in browser mode. Copy the loopback URL instead.",
    "dashboard.title": "Kubernetes Dashboard",
    "dashboard.starting": "Discovering Kubernetes Dashboard Service...",
    "dashboard.running": 'Dashboard loopback proxy is running for "{0}".',
    "dashboard.serviceInfo": "Service: {0}/{1} ({2}:{3})",
    "dashboard.openExternal": "Open in Browser",
    "dashboard.copyUrl": "Copy URL",
    "dashboard.stop": "Stop Proxy",
    "dashboard.stopped": "Kubernetes Dashboard proxy stopped.",
    "dashboard.browserModeNotice": "External browser launch is unavailable in browser mode. Copy the loopback URL below to open Kubernetes Dashboard manually.",
    "helm.reposTitle": "Helm Repos",
    "helm.reposEmpty": "No Helm repositories found in local repositories.yaml.",
    "helm.reposRefresh": "Refresh Helm Repos",
    "helm.reposRefreshed": "Helm repositories refreshed into isolated cache.",
    "helm.reposMissingIndex": "Index file missing locally. Click Refresh Helm Repos to populate the isolated cache.",
    "helm.chartTools": "Helm Chart Tools",
    "helm.tabTitle": "Helm",
    "helm.empty": "Select a Helm Release, Revision, or Chart action to inspect or render output here.",
    "action.helmGet": "Helm Get",
    "action.helmInstall": "Helm Install",
    "action.helmRollback": "Helm Rollback",
    "action.helmUninstall": "Helm Uninstall",
    "action.helmVersion": "Helm Version",
    "action.helmInspectChart": "Inspect Chart",
    "action.helmFetchValues": "Fetch Values",
    "action.helmDependencies": "Dependencies",
    "action.helmFetch": "Fetch Chart",
    "action.helmTemplate": "Template",
    "action.helmTemplatePreview": "Template Preview",
    "action.helmLint": "Lint Chart",
    "action.helmDryRun": "Dry Run",
    "action.helmDepUp": "Dependency Update",
    "action.helmCreate": "Create Chart",
    "action.helmPackage": "Package Chart",
    "action.helmInsertReq": "Insert Dependency",
    "action.helmConvertToTemplate": "Convert to Template",
    "action.helmParameterise": "Parameterise",
    "action.minikubeStatus": "Minikube Status",
    "action.minikubeStart": "Minikube Start",
    "action.minikubeStop": "Minikube Stop",
    "helm.getManifest": "Manifest",
    "helm.getNotes": "Notes",
    "helm.getValues": "Values",
    "helm.valuesMasked": "Values are hidden by default to protect sensitive configuration.",
    "helm.revealValues": "Reveal Values",
    "helm.hideValues": "Hide Values",
    "helm.saveAs": "Save As...",
    "helm.savedAs": 'Saved "{0}".',
    "helm.saveUnavailable": "File export is unavailable in this host environment.",
    "helm.allDocuments": "All YAML",
    "helm.docCount": "{0} rendered document(s)",
    "helm.releaseName": "Release Name",
    "helm.namespace": "Namespace",
    "helm.chartRef": "Chart Reference",
    "helm.versionOptional": "Version (optional)",
    "helm.valuesYaml": "Values YAML (streamed via stdin, never written to temp files)",
    "helm.createNamespace": "Create namespace if missing (--create-namespace)",
    "helm.revision": "Target Revision",
    "helm.chartDir": "Local Chart Directory",
    "helm.parentDir": "Parent Directory",
    "helm.chartName": "New Chart Name",
    "helm.destinationDir": "Destination Directory",
    "helm.destinationOptional": "Destination Directory (optional)",
    "helm.untar": "Untar chart archive (--untar)",
    "helm.depName": "Dependency Name",
    "helm.depVersion": "Dependency Version",
    "helm.depRepo": "Repository URL",
    "helm.sourceYaml": "Kubernetes YAML Manifest",
    "helm.filePathOptional": "Or Local YAML File Path (optional)",
    "helm.templateName": "Template File Name (e.g. deployment.yaml)",
    "helm.writeToDisk": "Write generated file(s) to local chart directory",
    "helm.templateYaml": "Template YAML",
    "helm.templateRelPath": "Template Relative Path (e.g. templates/deployment.yaml)",
    "helm.propertyPath": "YAML Property Path (e.g. spec.replicas)",
    "helm.parameterName": "Values Parameter Name (e.g. replicaCount)",
    "helm.run": "Run",
    "helm.installTitle": "Helm Install",
    "helm.rollbackTitle": 'Helm Rollback "{0}"',
    "helm.uninstallTitle": 'Helm Uninstall "{0}"?',
    "helm.uninstallMsg": 'This uninstalls Helm release "{0}" from namespace "{1}".',
    "helm.lintPassed": "Lint Passed (exit 0)",
    "helm.lintFailed": "Lint Failed (exit {0})",
    "helm.readOnlyBlocked": "Read-Only Mode is active. Write operations are disabled.",
    "helm.noNotes": "(no release notes)",
    "helm.emptyManifest": "# (empty manifest)",
    "helm.emptyOutput": "# (empty output)",
    "helm.noDependencies": "(no dependencies)",
    "helm.invalidRevision": "Revision must be an integer >= 1.",
    "helm.versionDesc": "Check the configured local Helm CLI version.",
    "minikube.statusTitle": "Minikube Status ({0})",
    "minikube.startTitle": 'Start Minikube "{0}"?',
    "minikube.startMsg": 'Starts the local Minikube cluster for profile "{0}".',
    "minikube.stopTitle": 'Stop Minikube "{0}"?',
    "minikube.stopMsg": 'Stops the local Minikube cluster for profile "{0}".',
    "minikube.running": "Running",
    "minikube.stopped": "Stopped"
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
    "kubeconfig.namespaceUnchanged": '\u547D\u540D\u7A7A\u95F4 "{0}" \u5DF2\u662F\u5F53\u524D\u9009\u4E2D\u9879\u3002',
    "toolbar.portForwards": "\u7AEF\u53E3\u8F6C\u53D1\u4F1A\u8BDD",
    "toolbar.dashboard": "Kubernetes Dashboard",
    "action.terminal": "\u7EC8\u7AEF",
    "action.exec": "\u6267\u884C\u547D\u4EE4 (Exec)",
    "action.portForward": "\u7AEF\u53E3\u8F6C\u53D1",
    "action.showPortForwards": "\u663E\u793A\u7AEF\u53E3\u8F6C\u53D1\u4F1A\u8BDD",
    "action.dashboard": "\u6253\u5F00 Dashboard",
    "inspector.tabTerminal": "\u7EC8\u7AEF",
    "inspector.tabPortForwards": "\u7AEF\u53E3\u8F6C\u53D1",
    "terminal.empty": "\u6682\u65E0\u6D3B\u8DC3\u7EC8\u7AEF\u4F1A\u8BDD\u3002\u5728 Pod \u4E0A\u6253\u5F00\u201C\u7EC8\u7AEF\u201D\u5373\u53EF\u542F\u52A8\u5BB9\u5668\u4EA4\u4E92\u5F0F Shell\u3002",
    "terminal.container": "\u5BB9\u5668",
    "terminal.shell": "Shell",
    "terminal.connect": "\u542F\u52A8\u7EC8\u7AEF",
    "terminal.newSession": "\u65B0\u5EFA\u7EC8\u7AEF",
    "terminal.terminate": "\u7EC8\u6B62\u4F1A\u8BDD",
    "terminal.clear": "\u6E05\u5C4F",
    "terminal.statusConnecting": "\u8FDE\u63A5\u4E2D",
    "terminal.statusConnected": "\u5DF2\u8FDE\u63A5",
    "terminal.statusClosed": "\u5DF2\u5173\u95ED",
    "terminal.statusError": "\u9519\u8BEF",
    "terminal.exitedWithCode": "\u8FDB\u7A0B\u5DF2\u9000\u51FA\uFF0C\u9000\u51FA\u7801\uFF1A{0}\u3002",
    "terminal.reattached": "\u5DF2\u91CD\u65B0\u8FDE\u63A5\u5230\u6D3B\u8DC3\u7EC8\u7AEF\u4F1A\u8BDD ({0})\u3002",
    "terminal.readOnlyNotice": "\u5F53\u524D\u4E3A\u53EA\u8BFB\u6A21\u5F0F\uFF0C\u5DF2\u7981\u7528\u542F\u52A8\u4EA4\u4E92\u5F0F\u7EC8\u7AEF\u3002",
    "terminal.terminated": "\u7EC8\u7AEF\u4F1A\u8BDD\u5DF2\u7EC8\u6B62\u3002",
    "exec.title": '\u5728 Pod "{0}" \u4E2D\u6267\u884C\u547D\u4EE4',
    "exec.container": "\u5BB9\u5668",
    "exec.commandLabel": "\u547D\u4EE4\u53C2\u6570\uFF08\u7A7A\u683C\u5206\u9694\u6216\u6BCF\u884C\u4E00\u4E2A\u53C2\u6570\uFF0C\u4E0D\u8FDB\u884C\u670D\u52A1\u7AEF Shell \u63D2\u503C\uFF09",
    "exec.commandPlaceholder": "ls -la /app",
    "exec.argsPreview": "\u5B9E\u9645\u53C2\u6570\u6570\u7EC4 (argv)\uFF1A",
    "exec.timeoutLabel": "\u8D85\u65F6 (\u6BEB\u79D2)",
    "exec.run": "\u6267\u884C\u547D\u4EE4",
    "exec.running": "\u6267\u884C\u4E2D...",
    "exec.exitCode": "\u9000\u51FA\u7801\uFF1A{0}",
    "exec.stdout": "\u6807\u51C6\u8F93\u51FA (stdout)",
    "exec.stderr": "\u6807\u51C6\u9519\u8BEF (stderr)",
    "exec.emptyOutput": "\uFF08\u7A7A\uFF09",
    "exec.readOnlyNotice": "\u5F53\u524D\u4E3A\u53EA\u8BFB\u6A21\u5F0F\uFF0C\u5DF2\u7981\u7528\u5BB9\u5668 Exec\u3002",
    "exec.commandRequired": "\u8BF7\u81F3\u5C11\u8F93\u5165\u4E00\u4E2A\u547D\u4EE4\u53C2\u6570\u3002",
    "pf.title": '\u7AEF\u53E3\u8F6C\u53D1\uFF1A{0} "{1}"',
    "pf.inspecting": "\u6B63\u5728\u68C0\u67E5\u5DF2\u58F0\u660E\u7684\u7AEF\u53E3...",
    "pf.remotePort": "\u8FDC\u7AEF\u7AEF\u53E3 (1-65535)",
    "pf.localPort": "127.0.0.1 \u672C\u5730\u7AEF\u53E3\uFF08\u53EF\u9009\uFF0C\u7559\u7A7A\u81EA\u52A8\u5206\u914D\uFF09",
    "pf.localPortPlaceholder": "\u81EA\u52A8\u5206\u914D\u672C\u5730\u56DE\u73AF\u7AEF\u53E3",
    "pf.backendPod": "\u540E\u7AEF Pod\uFF08\u5FC5\u9009\uFF09",
    "pf.selectBackendPod": "\u8BF7\u9009\u62E9\u4E00\u4E2A\u540E\u7AEF Pod...",
    "pf.noDeclaredPorts": "\u672A\u53D1\u73B0\u5DF2\u58F0\u660E\u7684 TCP \u7AEF\u53E3\uFF0C\u8BF7\u624B\u52A8\u8F93\u5165\u8FDC\u7AEF\u7AEF\u53E3\u3002",
    "pf.noBackendPods": "\u8BE5 Deployment \u672A\u5339\u914D\u5230\u53EF\u7528\u7684\u540E\u7AEF Pod\u3002",
    "pf.start": "\u5F00\u59CB\u7AEF\u53E3\u8F6C\u53D1",
    "pf.started": "\u5DF2\u8F6C\u53D1 127.0.0.1:{0} -> {1}:{2}\u3002",
    "pf.stopped": "\u5DF2\u505C\u6B62 127.0.0.1:{0} \u7684\u7AEF\u53E3\u8F6C\u53D1\u3002",
    "pf.empty": "\u6682\u65E0\u6D3B\u8DC3\u7AEF\u53E3\u8F6C\u53D1\u3002\u53F3\u952E\u70B9\u51FB Pod\u3001Service \u6216 Deployment \u5E76\u9009\u62E9\u201C\u7AEF\u53E3\u8F6C\u53D1\u201D\u3002",
    "pf.colTarget": "\u76EE\u6807\u8D44\u6E90",
    "pf.colAddress": "\u56DE\u73AF\u5730\u5740",
    "pf.colTraffic": "\u8FDE\u63A5\u6570 / \u5B57\u8282\u6570",
    "pf.colStatus": "\u72B6\u6001",
    "pf.copyUrl": "\u590D\u5236\u5730\u5740",
    "pf.openExternal": "\u6253\u5F00",
    "pf.stop": "\u505C\u6B62",
    "pf.statusActive": "\u6D3B\u8DC3",
    "pf.statusError": "\u9519\u8BEF",
    "pf.statusStopped": "\u5DF2\u505C\u6B62",
    "pf.browserOpenUnavailable": "\u6D4F\u89C8\u5668\u6A21\u5F0F\u4E0B\u65E0\u6CD5\u76F4\u63A5\u8C03\u7528\u5916\u90E8\u6D4F\u89C8\u5668\uFF0C\u8BF7\u590D\u5236\u672C\u5730\u56DE\u73AF\u5730\u5740\u624B\u52A8\u6253\u5F00\u3002",
    "dashboard.title": "Kubernetes Dashboard",
    "dashboard.starting": "\u6B63\u5728\u67E5\u627E\u96C6\u7FA4\u4E2D\u7684 Kubernetes Dashboard Service...",
    "dashboard.running": '\u5DF2\u4E3A "{0}" \u542F\u52A8 Dashboard \u672C\u5730\u56DE\u73AF\u4EE3\u7406\u3002',
    "dashboard.serviceInfo": "\u670D\u52A1\uFF1A{0}/{1} ({2}:{3})",
    "dashboard.openExternal": "\u5728\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00",
    "dashboard.copyUrl": "\u590D\u5236\u5730\u5740",
    "dashboard.stop": "\u505C\u6B62\u4EE3\u7406",
    "dashboard.stopped": "Kubernetes Dashboard \u4EE3\u7406\u5DF2\u505C\u6B62\u3002",
    "dashboard.browserModeNotice": "\u6D4F\u89C8\u5668\u6A21\u5F0F\u4E0B\u65E0\u6CD5\u81EA\u52A8\u8C03\u7528\u5916\u90E8\u6D4F\u89C8\u5668\uFF0C\u8BF7\u590D\u5236\u4E0B\u65B9\u56DE\u73AF\u5730\u5740\u624B\u52A8\u8BBF\u95EE Kubernetes Dashboard\u3002",
    "helm.reposTitle": "Helm Repos",
    "helm.reposEmpty": "\u5728\u672C\u5730 repositories.yaml \u4E2D\u672A\u627E\u5230 Helm \u4ED3\u5E93\u3002",
    "helm.reposRefresh": "\u5237\u65B0 Helm \u4ED3\u5E93",
    "helm.reposRefreshed": "Helm \u4ED3\u5E93\u7D22\u5F15\u5DF2\u5237\u65B0\u5230\u9694\u79BB\u7F13\u5B58\u76EE\u5F55\u3002",
    "helm.reposMissingIndex": "\u672C\u5730\u7F3A\u5C11\u7D22\u5F15\u6587\u4EF6\u3002\u8BF7\u70B9\u51FB\u201C\u5237\u65B0 Helm \u4ED3\u5E93\u201D\u66F4\u65B0\u9694\u79BB\u7F13\u5B58\u3002",
    "helm.chartTools": "Helm Chart \u5DE5\u5177",
    "helm.tabTitle": "Helm",
    "helm.empty": "\u9009\u62E9\u4E00\u4E2A Helm Release\u3001\u7248\u672C\u6216 Chart \u64CD\u4F5C\u4EE5\u5728\u6B64\u67E5\u770B\u8BE6\u60C5\u6216\u6E32\u67D3\u7ED3\u679C\u3002",
    "action.helmGet": "Helm Get",
    "action.helmInstall": "Helm Install",
    "action.helmRollback": "Helm Rollback",
    "action.helmUninstall": "Helm Uninstall",
    "action.helmVersion": "Helm \u7248\u672C",
    "action.helmInspectChart": "\u67E5\u770B Chart",
    "action.helmFetchValues": "\u83B7\u53D6 Values",
    "action.helmDependencies": "\u67E5\u770B\u4F9D\u8D56",
    "action.helmFetch": "\u62C9\u53D6 Chart",
    "action.helmTemplate": "\u6E32\u67D3 Template",
    "action.helmTemplatePreview": "Template \u9884\u89C8",
    "action.helmLint": "Lint \u68C0\u67E5",
    "action.helmDryRun": "Dry Run \u9884\u6F14",
    "action.helmDepUp": "\u66F4\u65B0\u4F9D\u8D56 (Dep Up)",
    "action.helmCreate": "\u521B\u5EFA Chart",
    "action.helmPackage": "\u6253\u5305 Chart",
    "action.helmInsertReq": "\u63D2\u5165\u4F9D\u8D56",
    "action.helmConvertToTemplate": "\u8F6C\u6362\u4E3A\u6A21\u677F",
    "action.helmParameterise": "\u53C2\u6570\u5316\u5B57\u6BB5",
    "action.minikubeStatus": "Minikube \u72B6\u6001",
    "action.minikubeStart": "\u542F\u52A8 Minikube",
    "action.minikubeStop": "\u505C\u6B62 Minikube",
    "helm.getManifest": "Manifest",
    "helm.getNotes": "Notes",
    "helm.getValues": "Values",
    "helm.valuesMasked": "Values \u9ED8\u8BA4\u906E\u7F69\u9690\u85CF\u4EE5\u4FDD\u62A4\u654F\u611F\u914D\u7F6E\u3002",
    "helm.revealValues": "\u663E\u793A Values",
    "helm.hideValues": "\u9690\u85CF Values",
    "helm.saveAs": "\u53E6\u5B58\u4E3A...",
    "helm.savedAs": '\u5DF2\u4FDD\u5B58 "{0}"\u3002',
    "helm.saveUnavailable": "\u5F53\u524D\u5BBF\u4E3B\u73AF\u5883\u4E0D\u652F\u6301\u53E6\u5B58\u4E3A\u5BFC\u51FA\u3002",
    "helm.allDocuments": "\u5168\u90E8 YAML",
    "helm.docCount": "\u5171\u6E32\u67D3 {0} \u4E2A\u6587\u6863",
    "helm.releaseName": "Release \u540D\u79F0",
    "helm.namespace": "\u547D\u540D\u7A7A\u95F4",
    "helm.chartRef": "Chart \u5F15\u7528",
    "helm.versionOptional": "\u7248\u672C\uFF08\u53EF\u9009\uFF09",
    "helm.valuesYaml": "Values YAML\uFF08\u901A\u8FC7 stdin \u4F20\u5165\uFF0C\u7EDD\u4E0D\u5199\u5165\u4E34\u65F6\u6587\u4EF6\uFF09",
    "helm.createNamespace": "\u547D\u540D\u7A7A\u95F4\u4E0D\u5B58\u5728\u65F6\u81EA\u52A8\u521B\u5EFA (--create-namespace)",
    "helm.revision": "\u76EE\u6807\u4FEE\u8BA2\u7248\u672C",
    "helm.chartDir": "\u672C\u5730 Chart \u76EE\u5F55",
    "helm.parentDir": "\u7236\u76EE\u5F55\u8DEF\u5F84",
    "helm.chartName": "\u65B0 Chart \u540D\u79F0",
    "helm.destinationDir": "\u76EE\u6807\u76EE\u5F55",
    "helm.destinationOptional": "\u76EE\u6807\u76EE\u5F55\uFF08\u53EF\u9009\uFF09",
    "helm.untar": "\u89E3\u538B Chart \u5F52\u6863 (--untar)",
    "helm.depName": "\u4F9D\u8D56\u540D\u79F0",
    "helm.depVersion": "\u4F9D\u8D56\u7248\u672C",
    "helm.depRepo": "\u4ED3\u5E93 URL",
    "helm.sourceYaml": "Kubernetes YAML \u6E05\u5355",
    "helm.filePathOptional": "\u6216\u672C\u5730 YAML \u6587\u4EF6\u8DEF\u5F84\uFF08\u53EF\u9009\uFF09",
    "helm.templateName": "\u6A21\u677F\u6587\u4EF6\u540D\uFF08\u5982 deployment.yaml\uFF09",
    "helm.writeToDisk": "\u5C06\u751F\u6210\u7684\u6587\u4EF6\u5199\u5165\u672C\u5730 Chart \u76EE\u5F55",
    "helm.templateYaml": "\u6A21\u677F YAML",
    "helm.templateRelPath": "\u6A21\u677F\u76F8\u5BF9\u8DEF\u5F84\uFF08\u5982 templates/deployment.yaml\uFF09",
    "helm.propertyPath": "YAML \u5C5E\u6027\u8DEF\u5F84\uFF08\u5982 spec.replicas\uFF09",
    "helm.parameterName": "Values \u53C2\u6570\u540D\uFF08\u5982 replicaCount\uFF09",
    "helm.run": "\u6267\u884C",
    "helm.installTitle": "Helm Install",
    "helm.rollbackTitle": 'Helm Rollback "{0}"',
    "helm.uninstallTitle": '\u5378\u8F7D Helm Release "{0}"\uFF1F',
    "helm.uninstallMsg": '\u6B64\u64CD\u4F5C\u5C06\u4ECE\u547D\u540D\u7A7A\u95F4 "{1}" \u5378\u8F7D Helm Release "{0}"\u3002',
    "helm.lintPassed": "Lint \u901A\u8FC7 (\u9000\u51FA\u7801 0)",
    "helm.lintFailed": "Lint \u5931\u8D25 (\u9000\u51FA\u7801 {0})",
    "helm.readOnlyBlocked": "\u5F53\u524D\u4E3A\u53EA\u8BFB\u6A21\u5F0F\uFF0C\u5DF2\u7981\u7528\u5199\u5165\u64CD\u4F5C\u3002",
    "helm.noNotes": "\uFF08\u65E0\u53D1\u5E03\u8BF4\u660E\uFF09",
    "helm.emptyManifest": "# \uFF08\u7A7A\u6E05\u5355\uFF09",
    "helm.emptyOutput": "# \uFF08\u7A7A\u8F93\u51FA\uFF09",
    "helm.noDependencies": "\uFF08\u65E0\u4F9D\u8D56\uFF09",
    "helm.invalidRevision": "\u4FEE\u8BA2\u7248\u672C\u5FC5\u987B\u662F\u5927\u4E8E\u7B49\u4E8E 1 \u7684\u6574\u6570\u3002",
    "helm.versionDesc": "\u68C0\u67E5\u5F53\u524D\u914D\u7F6E\u7684\u672C\u5730 Helm CLI \u7248\u672C\u3002",
    "minikube.statusTitle": "Minikube \u72B6\u6001 ({0})",
    "minikube.startTitle": '\u542F\u52A8 Minikube "{0}"\uFF1F',
    "minikube.startMsg": '\u5C06\u542F\u52A8 profile "{0}" \u5BF9\u5E94\u7684\u672C\u5730 Minikube \u96C6\u7FA4\u3002',
    "minikube.stopTitle": '\u505C\u6B62 Minikube "{0}"\uFF1F',
    "minikube.stopMsg": '\u5C06\u505C\u6B62 profile "{0}" \u5BF9\u5E94\u7684\u672C\u5730 Minikube \u96C6\u7FA4\u3002',
    "minikube.running": "\u8FD0\u884C\u4E2D",
    "minikube.stopped": "\u5DF2\u505C\u6B62"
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
    const el2 = document.createElement(tag);
    if (props) {
      if (props.id !== void 0) el2.id = props.id;
      if (props.className !== void 0) el2.className = props.className;
      if (props.title !== void 0) el2.title = props.title;
      if (props.role !== void 0) el2.setAttribute("role", props.role);
      if (props.tabIndex !== void 0) el2.tabIndex = props.tabIndex;
      if (props.hidden !== void 0) el2.hidden = props.hidden;
      if (props.dir !== void 0) el2.dir = props.dir;
      if (props.type !== void 0 && "type" in el2) {
        el2.type = props.type;
      }
      if (props.name !== void 0 && "name" in el2) {
        el2.name = props.name;
      }
      if (props.value !== void 0 && "value" in el2) {
        el2.value = props.value;
      }
      if (props.placeholder !== void 0 && "placeholder" in el2) {
        el2.placeholder = props.placeholder;
      }
      if (props.disabled !== void 0 && "disabled" in el2) {
        el2.disabled = props.disabled;
      }
      if (props.checked !== void 0 && "checked" in el2) {
        el2.checked = props.checked;
      }
      if (props.selected !== void 0 && "selected" in el2) {
        el2.selected = props.selected;
      }
      if (props.readOnly !== void 0 && "readOnly" in el2) {
        el2.readOnly = props.readOnly;
      }
      if (props.rows !== void 0 && el2 instanceof HTMLTextAreaElement) {
        el2.rows = props.rows;
      }
      if (props.cols !== void 0 && el2 instanceof HTMLTextAreaElement) {
        el2.cols = props.cols;
      }
      if (props.dataset) {
        for (const [key, val] of Object.entries(props.dataset)) {
          if (val !== void 0) {
            el2.dataset[key] = val;
          }
        }
      }
      if (props.attrs) {
        for (const [key, val] of Object.entries(props.attrs)) {
          if (val === void 0 || val === false) continue;
          el2.setAttribute(key, val === true ? "" : String(val));
        }
      }
      if (props.style) {
        for (const [key, val] of Object.entries(props.style)) {
          if (val !== void 0) {
            el2.style.setProperty(key, val);
          }
        }
      }
      const target = el2;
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
        el2.appendChild(document.createTextNode(String(child)));
      } else {
        el2.appendChild(child);
      }
    }
    return el2;
  }
  function clear(el2) {
    el2.replaceChildren();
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
    },
    "external-link": {
      paths: ["M9.5 2.5H13.5V6.5", "M7 9L13.5 2.5", "M12.5 9V12.5A1 1 0 0 1 11.5 13.5H3.5A1 1 0 0 1 2.5 12.5V4.5A1 1 0 0 1 3.5 3.5H7"]
    },
    dashboard: {
      paths: ["M2.5 3.5H7.2V7.2H2.5Z", "M8.8 3.5H13.5V9.2H8.8Z", "M2.5 8.8H7.2V12.5H2.5Z", "M8.8 10.8H13.5V12.5H8.8Z"]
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
      return [...this.rows].sort((a, b3) => {
        const av = col.getValue(a);
        const bv = col.getValue(b3);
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
          const tr2 = h(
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
          tbody.appendChild(tr2);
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
      const el2 = this.element.querySelector(`#${id}`);
      el2?.remove();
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
    const b3 = afterText === "" ? [] : afterText.split("\n");
    let prefix = 0;
    const minLen = Math.min(a.length, b3.length);
    while (prefix < minLen && a[prefix] === b3[prefix]) {
      prefix += 1;
    }
    let suffix = 0;
    while (suffix < a.length - prefix && suffix < b3.length - prefix && a[a.length - 1 - suffix] === b3[b3.length - 1 - suffix]) {
      suffix += 1;
    }
    const lines = [];
    let added = 0;
    let removed = 0;
    let unchanged = 0;
    for (let p2 = 0; p2 < prefix; p2 += 1) {
      lines.push({ kind: "context", oldLine: p2 + 1, newLine: p2 + 1, text: a[p2] ?? "" });
      unchanged += 1;
    }
    const midA = a.slice(prefix, a.length - suffix);
    const midB = b3.slice(prefix, b3.length - suffix);
    const m2 = midA.length;
    const n = midB.length;
    let oldNum = prefix + 1;
    let newNum = prefix + 1;
    if (m2 * n > maxDpCells) {
      for (let i = 0; i < m2; i += 1) {
        lines.push({ kind: "del", oldLine: oldNum, text: midA[i] ?? "" });
        oldNum += 1;
        removed += 1;
      }
      for (let j2 = 0; j2 < n; j2 += 1) {
        lines.push({ kind: "add", newLine: newNum, text: midB[j2] ?? "" });
        newNum += 1;
        added += 1;
      }
    } else if (m2 > 0 || n > 0) {
      const dp = Array.from({ length: m2 + 1 }, () => new Uint32Array(n + 1));
      for (let i2 = m2 - 1; i2 >= 0; i2 -= 1) {
        const row = dp[i2];
        const nextRow = dp[i2 + 1];
        for (let j3 = n - 1; j3 >= 0; j3 -= 1) {
          if (midA[i2] === midB[j3]) {
            row[j3] = (nextRow[j3 + 1] ?? 0) + 1;
          } else {
            row[j3] = Math.max(nextRow[j3] ?? 0, row[j3 + 1] ?? 0);
          }
        }
      }
      let i = 0;
      let j2 = 0;
      while (i < m2 && j2 < n) {
        if (midA[i] === midB[j2]) {
          lines.push({ kind: "context", oldLine: oldNum, newLine: newNum, text: midA[i] ?? "" });
          i += 1;
          j2 += 1;
          oldNum += 1;
          newNum += 1;
          unchanged += 1;
        } else if ((dp[i + 1]?.[j2] ?? 0) >= (dp[i]?.[j2 + 1] ?? 0)) {
          lines.push({ kind: "del", oldLine: oldNum, text: midA[i] ?? "" });
          i += 1;
          oldNum += 1;
          removed += 1;
        } else {
          lines.push({ kind: "add", newLine: newNum, text: midB[j2] ?? "" });
          j2 += 1;
          newNum += 1;
          added += 1;
        }
      }
      while (i < m2) {
        lines.push({ kind: "del", oldLine: oldNum, text: midA[i] ?? "" });
        i += 1;
        oldNum += 1;
        removed += 1;
      }
      while (j2 < n) {
        lines.push({ kind: "add", newLine: newNum, text: midB[j2] ?? "" });
        j2 += 1;
        newNum += 1;
        added += 1;
      }
    }
    for (let s15 = 0; s15 < suffix; s15 += 1) {
      const idxA = a.length - suffix + s15;
      const idxB = b3.length - suffix + s15;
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
      (el2) => !el2.hidden && el2.getAttribute("aria-hidden") !== "true"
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
      const initialTarget = focusables.find((el2) => el2.tagName === "INPUT" || el2.tagName === "TEXTAREA") ?? focusables[0];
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
        const enabled = buttons.filter((b3) => !b3.disabled);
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
      buttons.find((b3) => !b3.disabled)?.focus();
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
      for (const [id, el2] of this.rowElements.entries()) {
        el2.tabIndex = id === this.focusedId ? 0 : -1;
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
          const el2 = this.rowElements.get(currentRow.node.id);
          const rect = el2?.getBoundingClientRect();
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
    const ts2 = Date.parse(iso);
    if (!Number.isFinite(ts2)) return iso;
    const diffSec = Math.max(0, Math.floor((Date.now() - ts2) / 1e3));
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
        this.events = [...byUid.values()].sort((a, b3) => b3.sortTimestamp - a.sortTimestamp).slice(0, 500);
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
      this.watches = [...this.watches.filter((w2) => w2.watchId !== item.watchId), item];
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
      this.watches = this.watches.filter((w2) => w2.watchId !== watchId);
      this.onWatchCountChange?.(this.watches.length);
      if (res.response.ok) {
        this.toasts.show({ message: t(locale, "watch.deleted"), tone: "info" });
      }
      this.render();
    }
    handleStreamEvent(payload) {
      if (payload.kind !== "watch") return;
      const match = this.watches.find((w2) => w2.watchId === payload.streamId);
      if (match) {
        if (payload.done && payload.status === "stopped") {
          this.watches = this.watches.filter((w2) => w2.watchId !== payload.streamId);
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
          (w2) => h(
            "div",
            { className: "k8s-watch-card", dataset: { watchId: w2.watchId } },
            h(
              "div",
              { className: "k8s-watch-card-main" },
              h("span", { className: "k8s-watch-label" }, w2.label),
              this.renderStatusBadge(w2.status),
              h("span", { className: "k8s-muted-text k8s-mono" }, `rv:${w2.resourceVersion ?? "-"}`),
              h("span", { className: "k8s-muted-text" }, `${w2.eventCount} events`)
            ),
            h(
              "button",
              {
                type: "button",
                className: "k8s-btn k8s-btn-xs k8s-btn-danger",
                title: t(locale, "action.deleteWatch"),
                attrs: { "aria-label": t(locale, "action.deleteWatch") },
                onClick: () => {
                  void this.deleteWatch(w2.watchId);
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
      const selectedPod = this.pods.find((p2) => p2.name === this.selectedPodName);
      const ns2 = selectedPod?.namespace ?? this.targetNode.namespace ?? "default";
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
          namespace: ns2,
          params: {
            context: this.targetNode.context,
            namespace: ns2,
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
      const selectedPod = this.pods.find((p2) => p2.name === this.selectedPodName);
      const containers = selectedPod?.containers ?? [];
      const podSelect = h(
        "select",
        {
          className: "k8s-select",
          attrs: { "aria-label": t(locale, "logs.pod") },
          onChange: (ev) => {
            const select = ev.target;
            this.selectedPodName = select.value;
            const nextPod = this.pods.find((p2) => p2.name === this.selectedPodName);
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
        makeCheckbox(t(locale, "logs.timestamps"), this.timestamps, (v3) => {
          this.timestamps = v3;
        }),
        makeCheckbox(t(locale, "logs.previous"), this.previous, (v3) => {
          this.previous = v3;
        }),
        makeCheckbox(t(locale, "logs.follow"), this.follow, (v3) => {
          this.follow = v3;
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
          ...fields.flatMap(([k2, v3, mono]) => [
            h("dt", { className: "k8s-info-key" }, k2),
            h("dd", { className: mono ? "k8s-info-val k8s-mono" : "k8s-info-val" }, v3)
          ])
        )
      );
      if (info.preferredApiGroups.length > 0) {
        body.appendChild(
          h(
            "div",
            { className: "k8s-api-groups-pills" },
            ...info.preferredApiGroups.map((g2) => h("span", { className: "k8s-badge k8s-mono" }, g2))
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
        const ln2 = document.createElement("span");
        ln2.className = "k8s-code-ln";
        ln2.textContent = String(i + 1);
        row.appendChild(ln2);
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

  // src/panel/views/session-dialogs.ts
  function parseExecCommandArgs(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.includes("\n")) {
      return trimmed.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0);
    }
    const args = [];
    let current = "";
    let quote = null;
    let escaping = false;
    for (let i = 0; i < trimmed.length; i += 1) {
      const ch = trimmed[i];
      if (escaping) {
        current += ch;
        escaping = false;
        continue;
      }
      if (ch === "\\" && quote !== "'") {
        escaping = true;
        continue;
      }
      if (quote) {
        if (ch === quote) {
          quote = null;
        } else {
          current += ch;
        }
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        continue;
      }
      if (/\s/.test(ch)) {
        if (current.length > 0) {
          args.push(current);
          current = "";
        }
        continue;
      }
      current += ch;
    }
    if (current.length > 0) {
      args.push(current);
    }
    return args;
  }
  function formatByteCount(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  }
  function openExecDialog(options) {
    const { bridge, toasts, locale, readOnlyMode, node } = options;
    const podName = node.resource?.name ?? node.label;
    const namespace = node.namespace ?? node.resource?.namespace ?? "default";
    let podUid = node.resource?.uid ?? "";
    let selectedContainer = "";
    let running = false;
    const containerSelect = h(
      "select",
      {
        className: "k8s-select",
        attrs: { "aria-label": t(locale, "exec.container") },
        onChange: (ev) => {
          selectedContainer = ev.target.value;
        }
      },
      h("option", { value: "" }, "...")
    );
    const cmdInput = h("textarea", {
      className: "k8s-input k8s-mono",
      rows: 2,
      placeholder: t(locale, "exec.commandPlaceholder"),
      attrs: {
        "aria-label": t(locale, "exec.commandLabel"),
        spellcheck: "false"
      }
    });
    const timeoutInput = h("input", {
      type: "number",
      className: "k8s-input k8s-mono",
      value: "30000",
      attrs: { min: "1000", max: "115000", "aria-label": t(locale, "exec.timeoutLabel") }
    });
    const argvPreviewHost = h("div", { className: "k8s-exec-argv" });
    const resultHost = h("div", { className: "k8s-exec-result", hidden: true });
    const errorBanner = h("div", { className: "k8s-pf-error-banner", hidden: true });
    const renderArgvPreview = () => {
      const argv = parseExecCommandArgs(cmdInput.value);
      clear(argvPreviewHost);
      argvPreviewHost.appendChild(h("span", null, t(locale, "exec.argsPreview")));
      for (const arg of argv) {
        argvPreviewHost.appendChild(h("span", { className: "k8s-exec-arg-pill" }, arg));
      }
      return argv;
    };
    cmdInput.addEventListener("input", () => {
      renderArgvPreview();
    });
    const runBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-primary",
        disabled: readOnlyMode,
        onClick: () => void executeCommand()
      },
      createIcon("play", "", 12),
      t(locale, "exec.run")
    );
    const renderExecResult = (res) => {
      resultHost.hidden = false;
      clear(resultHost);
      const badgeCls = res.exitCode === 0 ? "k8s-badge k8s-badge-ready" : "k8s-badge k8s-badge-error";
      resultHost.appendChild(
        h(
          "div",
          { className: "k8s-exec-result-meta" },
          h("span", { className: badgeCls, dataset: { execExitCode: String(res.exitCode) } }, t(locale, "exec.exitCode", res.exitCode)),
          h("span", { className: "k8s-mono" }, `${res.durationMs} ms`)
        )
      );
      const buildStreamBlock = (label, text, isStderr) => h(
        "div",
        null,
        h(
          "div",
          { className: "k8s-exec-stream-header" },
          h("span", null, label),
          text ? h(
            "button",
            {
              type: "button",
              className: "k8s-btn k8s-btn-xs",
              onClick: () => {
                const ok = copyTextSync(text);
                toasts.show({
                  message: ok ? t(locale, "toast.copied", label) : t(locale, "toast.copyFailed"),
                  tone: ok ? "success" : "warning"
                });
              }
            },
            createIcon("copy", "", 11),
            t(locale, "inspector.copy")
          ) : null
        ),
        h(
          "pre",
          {
            className: isStderr ? "k8s-exec-pre is-stderr" : "k8s-exec-pre",
            dataset: { execStream: isStderr ? "stderr" : "stdout" }
          },
          text || t(locale, "exec.emptyOutput")
        )
      );
      resultHost.appendChild(buildStreamBlock(t(locale, "exec.stdout"), res.stdout, false));
      resultHost.appendChild(buildStreamBlock(t(locale, "exec.stderr"), res.stderr, true));
    };
    const executeCommand = async () => {
      if (readOnlyMode || running) return;
      errorBanner.hidden = true;
      const argv = renderArgvPreview();
      if (argv.length === 0) {
        errorBanner.hidden = false;
        errorBanner.textContent = t(locale, "exec.commandRequired");
        return;
      }
      if (!selectedContainer) {
        errorBanner.hidden = false;
        errorBanner.textContent = "Select a target container.";
        return;
      }
      const parsedTimeout = Number.parseInt(timeoutInput.value, 10);
      const timeoutMs = Number.isFinite(parsedTimeout) ? parsedTimeout : 3e4;
      running = true;
      runBtn.disabled = true;
      runBtn.textContent = t(locale, "exec.running");
      const res = await bridge.op(
        {
          op: "exec.run",
          context: node.context,
          namespace,
          params: {
            context: node.context,
            namespace,
            podName,
            podUid,
            container: selectedContainer,
            command: argv,
            timeoutMs
          }
        },
        { scope: "exec:run", timeoutMs: Math.min(12e4, timeoutMs + 5e3) }
      );
      running = false;
      runBtn.disabled = readOnlyMode;
      runBtn.textContent = t(locale, "exec.run");
      if (res.stale) return;
      if (!res.response.ok) {
        errorBanner.hidden = false;
        errorBanner.textContent = res.response.error.message;
        return;
      }
      renderExecResult(res.response.data);
    };
    const body = h(
      "div",
      { className: "k8s-exec-form" },
      readOnlyMode ? h("div", { className: "k8s-notice-box" }, t(locale, "exec.readOnlyNotice")) : null,
      h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "exec.container")), containerSelect),
      h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "exec.commandLabel")), cmdInput),
      argvPreviewHost,
      h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "exec.timeoutLabel")), timeoutInput),
      errorBanner,
      resultHost
    );
    const modal = new Modal({
      title: t(locale, "exec.title", podName),
      width: "lg",
      body,
      footer: [
        h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.close")),
        runBtn
      ]
    });
    modal.open();
    renderArgvPreview();
    void bridge.op(
      {
        op: "logs.targets",
        context: node.context,
        namespace,
        params: { context: node.context, resource: node.resource }
      },
      { scope: `exec:targets:${node.id}` }
    ).then((res) => {
      if (res.stale || !res.response.ok) return;
      const podOpt = res.response.data.pods[0];
      if (!podOpt) return;
      if (podOpt.uid && !podUid) podUid = podOpt.uid;
      clear(containerSelect);
      for (const c of podOpt.containers) {
        containerSelect.appendChild(
          h("option", { value: c.name }, c.category === "app" ? c.name : `${c.name} [${c.category}]`)
        );
      }
      selectedContainer = podOpt.containers[0]?.name ?? "";
      containerSelect.value = selectedContainer;
    });
    return modal;
  }
  function openPortForwardDialog(options) {
    const { bridge, toasts, locale, node, onStarted } = options;
    const targetKind = node.resource?.kind ?? "Pod";
    const targetName = node.resource?.name ?? node.label;
    let targetInfo = null;
    let starting = false;
    const statusLine = h("div", { className: "k8s-field-hint" }, t(locale, "pf.inspecting"));
    const portChipsHost = h("div", { className: "k8s-pf-port-chips", hidden: true });
    const errorBanner = h("div", { className: "k8s-pf-error-banner", hidden: true });
    const remotePortInput = h("input", {
      type: "number",
      className: "k8s-input k8s-mono",
      placeholder: "8080",
      attrs: { min: "1", max: "65535", "aria-label": t(locale, "pf.remotePort"), "data-role": "pf-remote-port" }
    });
    const localPortInput = h("input", {
      type: "number",
      className: "k8s-input k8s-mono",
      placeholder: t(locale, "pf.localPortPlaceholder"),
      attrs: { min: "1", max: "65535", "aria-label": t(locale, "pf.localPort"), "data-role": "pf-local-port" }
    });
    const backendPodSelect = h(
      "select",
      {
        className: "k8s-select",
        attrs: { "aria-label": t(locale, "pf.backendPod"), "data-role": "pf-backend-pod" }
      },
      h("option", { value: "" }, t(locale, "pf.selectBackendPod"))
    );
    const backendPodField = h(
      "label",
      { className: "k8s-field", hidden: true },
      h("span", { className: "k8s-field-label" }, t(locale, "pf.backendPod")),
      backendPodSelect
    );
    const startBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-primary",
        disabled: true,
        attrs: { "data-action": "pf-start" },
        onClick: () => void submitForward()
      },
      createIcon("port-forward", "", 12),
      t(locale, "pf.start")
    );
    const syncStartEnabled = () => {
      if (starting || !targetInfo) {
        startBtn.disabled = true;
        return;
      }
      const rPort = Number.parseInt(remotePortInput.value, 10);
      const validRemote = Number.isInteger(rPort) && rPort >= 1 && rPort <= 65535;
      const needsPod = targetInfo.requiresPodSelection;
      const hasPod = !needsPod || backendPodSelect.value.trim().length > 0;
      startBtn.disabled = !(validRemote && hasPod);
    };
    remotePortInput.addEventListener("input", syncStartEnabled);
    backendPodSelect.addEventListener("change", syncStartEnabled);
    const submitForward = async () => {
      if (!targetInfo || starting) return;
      errorBanner.hidden = true;
      const remotePort = Number.parseInt(remotePortInput.value, 10);
      const localPortRaw = localPortInput.value.trim();
      const localPort = localPortRaw ? Number.parseInt(localPortRaw, 10) : void 0;
      let backendPodName;
      let backendPodUid;
      if (targetInfo.requiresPodSelection) {
        backendPodName = backendPodSelect.value.trim();
        const matched = targetInfo.backendPods?.find((p2) => p2.name === backendPodName);
        backendPodUid = matched?.uid;
      }
      starting = true;
      syncStartEnabled();
      const res = await bridge.op(
        {
          op: "portforward.start",
          context: node.context,
          namespace: node.namespace,
          params: {
            context: node.context,
            resource: node.resource,
            remotePort,
            ...localPort !== void 0 ? { localPort } : {},
            ...backendPodName ? { backendPodName } : {},
            ...backendPodUid ? { backendPodUid } : {}
          }
        },
        { scope: "pf:start" }
      );
      starting = false;
      syncStartEnabled();
      if (res.stale) return;
      if (!res.response.ok) {
        errorBanner.hidden = false;
        errorBanner.textContent = res.response.error.message;
        return;
      }
      const session = res.response.data;
      modal.close();
      toasts.show({
        message: t(locale, "pf.started", session.localPort, session.podName, session.podRemotePort),
        tone: "success"
      });
      onStarted?.(session);
    };
    const body = h(
      "div",
      { className: "k8s-pf-form" },
      statusLine,
      portChipsHost,
      backendPodField,
      h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "pf.remotePort")), remotePortInput),
      h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, t(locale, "pf.localPort")), localPortInput),
      errorBanner
    );
    const modal = new Modal({
      title: t(locale, "pf.title", targetKind, targetName),
      width: "md",
      body,
      footer: [
        h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.cancel")),
        startBtn
      ]
    });
    modal.open();
    void bridge.op(
      {
        op: "portforward.inspectTarget",
        context: node.context,
        namespace: node.namespace,
        params: {
          context: node.context,
          resource: node.resource
        }
      },
      { scope: `pf:inspect:${node.id}` }
    ).then((res) => {
      if (res.stale) return;
      if (!res.response.ok) {
        statusLine.hidden = true;
        errorBanner.hidden = false;
        errorBanner.textContent = res.response.error.message;
        return;
      }
      targetInfo = res.response.data;
      statusLine.hidden = true;
      if (targetInfo.defaultRemotePort !== void 0) {
        remotePortInput.value = String(targetInfo.defaultRemotePort);
      } else {
        statusLine.hidden = false;
        statusLine.textContent = t(locale, "pf.noDeclaredPorts");
      }
      if (targetInfo.declaredTcpPorts.length > 0) {
        portChipsHost.hidden = false;
        clear(portChipsHost);
        for (const p2 of targetInfo.declaredTcpPorts) {
          const label = p2.name ? `${p2.port}/${p2.protocol} (${p2.name})` : `${p2.port}/${p2.protocol}`;
          portChipsHost.appendChild(
            h(
              "button",
              {
                type: "button",
                className: "k8s-btn k8s-btn-xs",
                onClick: () => {
                  remotePortInput.value = String(p2.port);
                  syncStartEnabled();
                }
              },
              label
            )
          );
        }
      }
      if (targetInfo.requiresPodSelection) {
        backendPodField.hidden = false;
        clear(backendPodSelect);
        backendPodSelect.appendChild(h("option", { value: "" }, t(locale, "pf.selectBackendPod")));
        const pods = targetInfo.backendPods ?? [];
        for (const pod of pods) {
          backendPodSelect.appendChild(
            h("option", { value: pod.name }, `${pod.name} (${pod.status})`)
          );
        }
        backendPodSelect.value = "";
        if (pods.length === 0) {
          errorBanner.hidden = false;
          errorBanner.textContent = targetInfo.warning ?? t(locale, "pf.noBackendPods");
        }
      }
      syncStartEnabled();
    });
    return modal;
  }
  var PortForwardSessionsView = class {
    element;
    bridge;
    orca;
    toasts;
    getLocale;
    onCountChange;
    sessions = [];
    constructor(options) {
      this.bridge = options.bridge;
      this.orca = options.orca;
      this.toasts = options.toasts;
      this.getLocale = options.getLocale;
      this.onCountChange = options.onCountChange;
      this.element = h("div", { className: "k8s-pf-sessions" });
      this.render();
    }
    activeCount() {
      return this.sessions.filter((s15) => s15.status === "active").length;
    }
    getSessions() {
      return [...this.sessions];
    }
    upsertSession(session) {
      const idx = this.sessions.findIndex((s15) => s15.sessionId === session.sessionId);
      if (session.status === "stopped") {
        if (idx !== -1) this.sessions.splice(idx, 1);
      } else if (idx !== -1) {
        this.sessions[idx] = session;
      } else {
        this.sessions.push(session);
      }
      this.onCountChange?.(this.activeCount());
      this.render();
    }
    async refreshList(context) {
      const res = await this.bridge.op(
        {
          op: "portforward.list",
          params: context ? { context } : {}
        },
        { scope: "pf:list", bindEpoch: false }
      );
      if (res.stale || !res.response.ok) return;
      this.sessions = Array.isArray(res.response.data?.sessions) ? res.response.data.sessions : [];
      this.onCountChange?.(this.activeCount());
      this.render();
    }
    handleStreamEvent(payload) {
      if (payload.kind !== "portforward") return;
      const first = Array.isArray(payload.items) ? payload.items[0] : void 0;
      if (first && first.sessionId) {
        this.upsertSession(first);
      } else if (payload.done) {
        this.sessions = this.sessions.filter((s15) => s15.sessionId !== payload.streamId);
        this.onCountChange?.(this.activeCount());
        this.render();
      }
    }
    reset() {
      this.sessions = [];
      this.onCountChange?.(0);
      this.render();
    }
    async stopSession(session) {
      const locale = this.getLocale();
      const res = await this.bridge.op(
        {
          op: "portforward.stop",
          params: { sessionId: session.sessionId }
        },
        { scope: `pf:stop:${session.sessionId}`, bindEpoch: false }
      );
      if (res.stale) return;
      if (!res.response.ok) {
        this.toasts.show({ message: res.response.error.message, tone: "error" });
        return;
      }
      this.sessions = this.sessions.filter((s15) => s15.sessionId !== session.sessionId);
      this.onCountChange?.(this.activeCount());
      this.render();
      this.toasts.show({ message: t(locale, "pf.stopped", session.localPort), tone: "info" });
    }
    render() {
      const locale = this.getLocale();
      clear(this.element);
      if (this.sessions.length === 0) {
        this.element.appendChild(
          createEmptyState({
            icon: "port-forward",
            title: t(locale, "inspector.tabPortForwards"),
            description: t(locale, "pf.empty")
          })
        );
        return;
      }
      const canOpenExternal = typeof this.orca?.shell?.openExternal === "function";
      for (const s15 of this.sessions) {
        const badgeCls = s15.status === "active" ? "k8s-badge k8s-badge-ready" : s15.status === "error" ? "k8s-badge k8s-badge-error" : "k8s-badge";
        const statusLabel = s15.status === "active" ? t(locale, "pf.statusActive") : s15.status === "error" ? t(locale, "pf.statusError") : t(locale, "pf.statusStopped");
        this.element.appendChild(
          h(
            "div",
            { className: "k8s-pf-card", dataset: { pfSessionId: s15.sessionId } },
            h(
              "div",
              { className: "k8s-pf-card-head" },
              h(
                "span",
                { className: "k8s-pf-card-title" },
                createIcon("port-forward", "k8s-tone-ready", 13),
                `${s15.targetKind} ${s15.namespace}/${s15.targetName}${s15.targetKind !== "Pod" ? ` \u2192 ${s15.podName}` : ""}`
              ),
              h("span", { className: badgeCls }, statusLabel)
            ),
            h(
              "div",
              { className: "k8s-pf-card-meta k8s-mono" },
              h("span", null, `${s15.localHost}:${s15.localPort} \u2192 :${s15.podRemotePort}`),
              h(
                "span",
                null,
                `conn ${s15.activeConnections}/${s15.totalConnections} \xB7 \u2193${formatByteCount(s15.bytesIn)} \u2191${formatByteCount(s15.bytesOut)}`
              )
            ),
            s15.lastError ? h("div", { className: "k8s-pf-error-banner" }, s15.lastError) : null,
            h(
              "div",
              { className: "k8s-pf-card-actions" },
              h(
                "button",
                {
                  type: "button",
                  className: "k8s-btn k8s-btn-xs",
                  onClick: () => {
                    const ok = copyTextSync(s15.url);
                    this.toasts.show({
                      message: ok ? t(locale, "toast.copied", s15.url) : t(locale, "toast.copyFailed"),
                      tone: ok ? "success" : "warning"
                    });
                  }
                },
                createIcon("copy", "", 11),
                t(locale, "pf.copyUrl")
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "k8s-btn k8s-btn-xs",
                  onClick: () => {
                    if (canOpenExternal) {
                      void this.orca.shell.openExternal(s15.url);
                    } else {
                      copyTextSync(s15.url);
                      this.toasts.show({ message: t(locale, "pf.browserOpenUnavailable"), tone: "info" });
                    }
                  }
                },
                createIcon("external-link", "", 11),
                t(locale, "pf.openExternal")
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "k8s-btn k8s-btn-xs k8s-btn-danger",
                  attrs: { "data-action": "pf-stop" },
                  onClick: () => void this.stopSession(s15)
                },
                createIcon("stop", "", 11),
                t(locale, "pf.stop")
              )
            )
          )
        );
      }
    }
  };
  function openDashboardLauncher(options) {
    const { bridge, orca, toasts, locale, context } = options;
    const contentHost = h("div", { className: "k8s-dashboard-box" }, h("p", null, t(locale, "dashboard.starting")));
    let activeSession = null;
    const stopBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-danger",
        hidden: true,
        attrs: { "data-action": "dashboard-stop" },
        onClick: () => {
          if (!activeSession) return;
          const sid = activeSession.sessionId;
          void bridge.op({ op: "dashboard.stop", params: { sessionId: sid } }, { bindEpoch: false }).then((res) => {
            if (!res.stale && res.response.ok) {
              activeSession = null;
              toasts.show({ message: t(locale, "dashboard.stopped"), tone: "info" });
              modal.close();
            }
          });
        }
      },
      createIcon("stop", "", 12),
      t(locale, "dashboard.stop")
    );
    const modal = new Modal({
      title: t(locale, "dashboard.title"),
      width: "md",
      body: contentHost,
      footer: [
        stopBtn,
        h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.close"))
      ]
    });
    modal.open();
    void bridge.op(
      {
        op: "dashboard.start",
        context,
        params: { context }
      },
      { scope: "dashboard:start" }
    ).then(async (res) => {
      if (res.stale) return;
      clear(contentHost);
      if (!res.response.ok) {
        contentHost.appendChild(
          h("div", { className: "k8s-pf-error-banner", dataset: { dashboardError: res.response.error.code } }, res.response.error.message)
        );
        return;
      }
      const session = res.response.data.session;
      activeSession = session;
      stopBtn.hidden = false;
      const canOpenExternal = typeof orca?.shell?.openExternal === "function";
      contentHost.appendChild(h("p", null, t(locale, "dashboard.running", session.context)));
      contentHost.appendChild(
        h(
          "div",
          { className: "k8s-field-hint k8s-mono" },
          t(locale, "dashboard.serviceInfo", session.serviceNamespace, session.serviceName, session.serviceScheme, session.servicePort)
        )
      );
      contentHost.appendChild(h("div", { className: "k8s-dashboard-url", dataset: { dashboardUrl: session.url } }, session.url));
      if (!canOpenExternal) {
        contentHost.appendChild(
          h("div", { className: "k8s-notice-box", dataset: { browserFallback: "true" } }, t(locale, "dashboard.browserModeNotice"))
        );
      }
      const actionsRow = h(
        "div",
        { className: "k8s-pf-card-actions" },
        canOpenExternal ? h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-primary",
            attrs: { "data-action": "dashboard-open-external" },
            onClick: () => {
              void orca.shell.openExternal(session.url);
            }
          },
          createIcon("external-link", "", 12),
          t(locale, "dashboard.openExternal")
        ) : null,
        h(
          "button",
          {
            type: "button",
            className: canOpenExternal ? "k8s-btn" : "k8s-btn k8s-btn-primary",
            attrs: { "data-action": "dashboard-copy-url" },
            onClick: () => {
              const ok = copyTextSync(session.url);
              toasts.show({
                message: ok ? t(locale, "toast.copied", session.url) : t(locale, "toast.copyFailed"),
                tone: ok ? "success" : "warning"
              });
            }
          },
          createIcon("copy", "", 12),
          t(locale, "dashboard.copyUrl")
        )
      );
      contentHost.appendChild(actionsRow);
      if (canOpenExternal) {
        try {
          await orca.shell.openExternal(session.url);
        } catch {
        }
      }
    });
    return modal;
  }

  // node_modules/.pnpm/@xterm+addon-serialize@0.14.0/node_modules/@xterm/addon-serialize/lib/addon-serialize.mjs
  var addon_serialize_exports = {};
  __export(addon_serialize_exports, {
    HTMLSerializeHandler: () => M,
    SerializeAddon: () => D
  });
  var m = 0;
  var p = 0;
  var g = 0;
  var b = 0;
  var I;
  ((r) => {
    function u(t2, a, s15, i) {
      return i !== void 0 ? `#${B(t2)}${B(a)}${B(s15)}${B(i)}` : `#${B(t2)}${B(a)}${B(s15)}`;
    }
    r.toCss = u;
    function o(t2, a, s15, i = 255) {
      return (t2 << 24 | a << 16 | s15 << 8 | i) >>> 0;
    }
    r.toRgba = o;
    function e(t2, a, s15, i) {
      return { css: r.toCss(t2, a, s15, i), rgba: r.toRgba(t2, a, s15, i) };
    }
    r.toColor = e;
  })(I ||= {});
  var $;
  ((i) => {
    function u(n, l) {
      if (b = (l.rgba & 255) / 255, b === 1) return { css: l.css, rgba: l.rgba };
      let f = l.rgba >> 24 & 255, d = l.rgba >> 16 & 255, c = l.rgba >> 8 & 255, C2 = n.rgba >> 24 & 255, h2 = n.rgba >> 16 & 255, x = n.rgba >> 8 & 255;
      m = C2 + Math.round((f - C2) * b), p = h2 + Math.round((d - h2) * b), g = x + Math.round((c - x) * b);
      let R = I.toCss(m, p, g), L2 = I.toRgba(m, p, g);
      return { css: R, rgba: L2 };
    }
    i.blend = u;
    function o(n) {
      return (n.rgba & 255) === 255;
    }
    i.isOpaque = o;
    function e(n, l, f) {
      let d = y.ensureContrastRatio(n.rgba, l.rgba, f);
      if (d) return I.toColor(d >> 24 & 255, d >> 16 & 255, d >> 8 & 255);
    }
    i.ensureContrastRatio = e;
    function r(n) {
      let l = (n.rgba | 255) >>> 0;
      return [m, p, g] = y.toChannels(l), { css: I.toCss(m, p, g), rgba: l };
    }
    i.opaque = r;
    function t2(n, l) {
      return b = Math.round(l * 255), [m, p, g] = y.toChannels(n.rgba), { css: I.toCss(m, p, g, b), rgba: I.toRgba(m, p, g, b) };
    }
    i.opacity = t2;
    function a(n, l) {
      return b = n.rgba & 255, t2(n, b * l / 255);
    }
    i.multiplyOpacity = a;
    function s15(n) {
      return [n.rgba >> 24 & 255, n.rgba >> 16 & 255, n.rgba >> 8 & 255];
    }
    i.toColorRGB = s15;
  })($ ||= {});
  var _;
  ((r) => {
    let u, o;
    try {
      let t2 = document.createElement("canvas");
      t2.width = 1, t2.height = 1;
      let a = t2.getContext("2d", { willReadFrequently: true });
      a && (u = a, u.globalCompositeOperation = "copy", o = u.createLinearGradient(0, 0, 1, 1));
    } catch {
    }
    function e(t2) {
      if (t2.match(/#[\da-f]{3,8}/i)) switch (t2.length) {
        case 4:
          return m = parseInt(t2.slice(1, 2).repeat(2), 16), p = parseInt(t2.slice(2, 3).repeat(2), 16), g = parseInt(t2.slice(3, 4).repeat(2), 16), I.toColor(m, p, g);
        case 5:
          return m = parseInt(t2.slice(1, 2).repeat(2), 16), p = parseInt(t2.slice(2, 3).repeat(2), 16), g = parseInt(t2.slice(3, 4).repeat(2), 16), b = parseInt(t2.slice(4, 5).repeat(2), 16), I.toColor(m, p, g, b);
        case 7:
          return { css: t2, rgba: (parseInt(t2.slice(1), 16) << 8 | 255) >>> 0 };
        case 9:
          return { css: t2, rgba: parseInt(t2.slice(1), 16) >>> 0 };
      }
      let a = t2.match(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(,\s*(0|1|\d?\.(\d+))\s*)?\)/);
      if (a) return m = parseInt(a[1]), p = parseInt(a[2]), g = parseInt(a[3]), b = Math.round((a[5] === void 0 ? 1 : parseFloat(a[5])) * 255), I.toColor(m, p, g, b);
      if (!u || !o) throw new Error("css.toColor: Unsupported css format");
      if (u.fillStyle = o, u.fillStyle = t2, typeof u.fillStyle != "string") throw new Error("css.toColor: Unsupported css format");
      if (u.fillRect(0, 0, 1, 1), [m, p, g, b] = u.getImageData(0, 0, 1, 1).data, b !== 255) throw new Error("css.toColor: Unsupported css format");
      return { rgba: I.toRgba(m, p, g, b), css: t2 };
    }
    r.toColor = e;
  })(_ ||= {});
  var v;
  ((e) => {
    function u(r) {
      return o(r >> 16 & 255, r >> 8 & 255, r & 255);
    }
    e.relativeLuminance = u;
    function o(r, t2, a) {
      let s15 = r / 255, i = t2 / 255, n = a / 255, l = s15 <= 0.03928 ? s15 / 12.92 : Math.pow((s15 + 0.055) / 1.055, 2.4), f = i <= 0.03928 ? i / 12.92 : Math.pow((i + 0.055) / 1.055, 2.4), d = n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
      return l * 0.2126 + f * 0.7152 + d * 0.0722;
    }
    e.relativeLuminance2 = o;
  })(v ||= {});
  var y;
  ((a) => {
    function u(s15, i) {
      if (b = (i & 255) / 255, b === 1) return i;
      let n = i >> 24 & 255, l = i >> 16 & 255, f = i >> 8 & 255, d = s15 >> 24 & 255, c = s15 >> 16 & 255, C2 = s15 >> 8 & 255;
      return m = d + Math.round((n - d) * b), p = c + Math.round((l - c) * b), g = C2 + Math.round((f - C2) * b), I.toRgba(m, p, g);
    }
    a.blend = u;
    function o(s15, i, n) {
      let l = v.relativeLuminance(s15 >> 8), f = v.relativeLuminance(i >> 8);
      if (F(l, f) < n) {
        if (f < l) {
          let h2 = e(s15, i, n), x = F(l, v.relativeLuminance(h2 >> 8));
          if (x < n) {
            let R = r(s15, i, n), L2 = F(l, v.relativeLuminance(R >> 8));
            return x > L2 ? h2 : R;
          }
          return h2;
        }
        let c = r(s15, i, n), C2 = F(l, v.relativeLuminance(c >> 8));
        if (C2 < n) {
          let h2 = e(s15, i, n), x = F(l, v.relativeLuminance(h2 >> 8));
          return C2 > x ? c : h2;
        }
        return c;
      }
    }
    a.ensureContrastRatio = o;
    function e(s15, i, n) {
      let l = s15 >> 24 & 255, f = s15 >> 16 & 255, d = s15 >> 8 & 255, c = i >> 24 & 255, C2 = i >> 16 & 255, h2 = i >> 8 & 255, x = F(v.relativeLuminance2(c, C2, h2), v.relativeLuminance2(l, f, d));
      for (; x < n && (c > 0 || C2 > 0 || h2 > 0); ) c -= Math.max(0, Math.ceil(c * 0.1)), C2 -= Math.max(0, Math.ceil(C2 * 0.1)), h2 -= Math.max(0, Math.ceil(h2 * 0.1)), x = F(v.relativeLuminance2(c, C2, h2), v.relativeLuminance2(l, f, d));
      return (c << 24 | C2 << 16 | h2 << 8 | 255) >>> 0;
    }
    a.reduceLuminance = e;
    function r(s15, i, n) {
      let l = s15 >> 24 & 255, f = s15 >> 16 & 255, d = s15 >> 8 & 255, c = i >> 24 & 255, C2 = i >> 16 & 255, h2 = i >> 8 & 255, x = F(v.relativeLuminance2(c, C2, h2), v.relativeLuminance2(l, f, d));
      for (; x < n && (c < 255 || C2 < 255 || h2 < 255); ) c = Math.min(255, c + Math.ceil((255 - c) * 0.1)), C2 = Math.min(255, C2 + Math.ceil((255 - C2) * 0.1)), h2 = Math.min(255, h2 + Math.ceil((255 - h2) * 0.1)), x = F(v.relativeLuminance2(c, C2, h2), v.relativeLuminance2(l, f, d));
      return (c << 24 | C2 << 16 | h2 << 8 | 255) >>> 0;
    }
    a.increaseLuminance = r;
    function t2(s15) {
      return [s15 >> 24 & 255, s15 >> 16 & 255, s15 >> 8 & 255, s15 & 255];
    }
    a.toChannels = t2;
  })(y ||= {});
  function B(u) {
    let o = u.toString(16);
    return o.length < 2 ? "0" + o : o;
  }
  function F(u, o) {
    return u < o ? (o + 0.05) / (u + 0.05) : (u + 0.05) / (o + 0.05);
  }
  var E = Object.freeze((() => {
    let u = [_.toColor("#2e3436"), _.toColor("#cc0000"), _.toColor("#4e9a06"), _.toColor("#c4a000"), _.toColor("#3465a4"), _.toColor("#75507b"), _.toColor("#06989a"), _.toColor("#d3d7cf"), _.toColor("#555753"), _.toColor("#ef2929"), _.toColor("#8ae234"), _.toColor("#fce94f"), _.toColor("#729fcf"), _.toColor("#ad7fa8"), _.toColor("#34e2e2"), _.toColor("#eeeeec")], o = [0, 95, 135, 175, 215, 255];
    for (let e = 0; e < 216; e++) {
      let r = o[e / 36 % 6 | 0], t2 = o[e / 6 % 6 | 0], a = o[e % 6];
      u.push({ css: I.toCss(r, t2, a), rgba: I.toRgba(r, t2, a) });
    }
    for (let e = 0; e < 24; e++) {
      let r = 8 + e * 10;
      u.push({ css: I.toCss(r, r, r), rgba: I.toRgba(r, r, r) });
    }
    return u;
  })());
  function A(u, o, e) {
    return Math.max(o, Math.min(u, e));
  }
  function O(u) {
    switch (u) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
    }
    return u;
  }
  var S = class {
    constructor(o) {
      this._buffer = o;
    }
    serialize(o, e) {
      let r = this._buffer.getNullCell(), t2 = this._buffer.getNullCell(), a = r, s15 = o.start.y, i = o.end.y, n = o.start.x, l = o.end.x;
      this._beforeSerialize(i - s15, s15, i);
      for (let f = s15; f <= i; f++) {
        let d = this._buffer.getLine(f);
        if (d) {
          let c = f === o.start.y ? n : 0, C2 = f === o.end.y ? l : d.length;
          for (let h2 = c; h2 < C2; h2++) {
            let x = d.getCell(h2, a === r ? t2 : r);
            if (!x) {
              console.warn(`Can't get cell at row=${f}, col=${h2}`);
              continue;
            }
            this._nextCell(x, a, f, h2), a = x;
          }
        }
        this._rowEnd(f, f === i);
      }
      return this._afterSerialize(), this._serializeString(e);
    }
    _nextCell(o, e, r, t2) {
    }
    _rowEnd(o, e) {
    }
    _beforeSerialize(o, e, r) {
    }
    _afterSerialize() {
    }
    _serializeString(o) {
      return "";
    }
  };
  function T(u, o) {
    return u.getFgColorMode() === o.getFgColorMode() && u.getFgColor() === o.getFgColor();
  }
  function w(u, o) {
    return u.getBgColorMode() === o.getBgColorMode() && u.getBgColor() === o.getBgColor();
  }
  function z(u, o) {
    return u.isInverse() === o.isInverse() && u.isBold() === o.isBold() && u.isUnderline() === o.isUnderline() && u.isOverline() === o.isOverline() && u.isBlink() === o.isBlink() && u.isInvisible() === o.isInvisible() && u.isItalic() === o.isItalic() && u.isDim() === o.isDim() && u.isStrikethrough() === o.isStrikethrough();
  }
  var k = class extends S {
    constructor(e, r) {
      super(e);
      this._terminal = r;
      this._rowIndex = 0;
      this._allRows = new Array();
      this._allRowSeparators = new Array();
      this._currentRow = "";
      this._nullCellCount = 0;
      this._cursorStyle = this._buffer.getNullCell();
      this._cursorStyleRow = 0;
      this._cursorStyleCol = 0;
      this._backgroundCell = this._buffer.getNullCell();
      this._firstRow = 0;
      this._lastCursorRow = 0;
      this._lastCursorCol = 0;
      this._lastContentCursorRow = 0;
      this._lastContentCursorCol = 0;
      this._thisRowLastChar = this._buffer.getNullCell();
      this._thisRowLastSecondChar = this._buffer.getNullCell();
      this._nextRowFirstChar = this._buffer.getNullCell();
    }
    _beforeSerialize(e, r, t2) {
      this._allRows = new Array(e), this._lastContentCursorRow = r, this._lastCursorRow = r, this._firstRow = r;
    }
    _rowEnd(e, r) {
      this._nullCellCount > 0 && !w(this._cursorStyle, this._backgroundCell) && (this._currentRow += `\x1B[${this._nullCellCount}X`);
      let t2 = "";
      if (!r) {
        e - this._firstRow >= this._terminal.rows && this._buffer.getLine(this._cursorStyleRow)?.getCell(this._cursorStyleCol, this._backgroundCell);
        let a = this._buffer.getLine(e), s15 = this._buffer.getLine(e + 1);
        if (!s15.isWrapped) t2 = `\r
`, this._lastCursorRow = e + 1, this._lastCursorCol = 0;
        else {
          t2 = "";
          let i = a.getCell(a.length - 1, this._thisRowLastChar), n = a.getCell(a.length - 2, this._thisRowLastSecondChar), l = s15.getCell(0, this._nextRowFirstChar), f = l.getWidth() > 1, d = false;
          (l.getChars() && f ? this._nullCellCount <= 1 : this._nullCellCount <= 0) && ((i.getChars() || i.getWidth() === 0) && w(i, l) && (d = true), f && (n.getChars() || n.getWidth() === 0) && w(i, l) && w(n, l) && (d = true)), d || (t2 = "-".repeat(this._nullCellCount + 1), t2 += "\x1B[1D\x1B[1X", this._nullCellCount > 0 && (t2 += "\x1B[A", t2 += `\x1B[${a.length - this._nullCellCount}C`, t2 += `\x1B[${this._nullCellCount}X`, t2 += `\x1B[${a.length - this._nullCellCount}D`, t2 += "\x1B[B"), this._lastContentCursorRow = e + 1, this._lastContentCursorCol = 0, this._lastCursorRow = e + 1, this._lastCursorCol = 0);
        }
      }
      this._allRows[this._rowIndex] = this._currentRow, this._allRowSeparators[this._rowIndex++] = t2, this._currentRow = "", this._nullCellCount = 0;
    }
    _diffStyle(e, r) {
      let t2 = [], a = !T(e, r), s15 = !w(e, r), i = !z(e, r);
      if (a || s15 || i) if (e.isAttributeDefault()) r.isAttributeDefault() || t2.push(0);
      else {
        if (a) {
          let n = e.getFgColor();
          e.isFgRGB() ? t2.push(38, 2, n >>> 16 & 255, n >>> 8 & 255, n & 255) : e.isFgPalette() ? n >= 16 ? t2.push(38, 5, n) : t2.push(n & 8 ? 90 + (n & 7) : 30 + (n & 7)) : t2.push(39);
        }
        if (s15) {
          let n = e.getBgColor();
          e.isBgRGB() ? t2.push(48, 2, n >>> 16 & 255, n >>> 8 & 255, n & 255) : e.isBgPalette() ? n >= 16 ? t2.push(48, 5, n) : t2.push(n & 8 ? 100 + (n & 7) : 40 + (n & 7)) : t2.push(49);
        }
        i && (e.isInverse() !== r.isInverse() && t2.push(e.isInverse() ? 7 : 27), e.isBold() !== r.isBold() && t2.push(e.isBold() ? 1 : 22), e.isUnderline() !== r.isUnderline() && t2.push(e.isUnderline() ? 4 : 24), e.isOverline() !== r.isOverline() && t2.push(e.isOverline() ? 53 : 55), e.isBlink() !== r.isBlink() && t2.push(e.isBlink() ? 5 : 25), e.isInvisible() !== r.isInvisible() && t2.push(e.isInvisible() ? 8 : 28), e.isItalic() !== r.isItalic() && t2.push(e.isItalic() ? 3 : 23), e.isDim() !== r.isDim() && t2.push(e.isDim() ? 2 : 22), e.isStrikethrough() !== r.isStrikethrough() && t2.push(e.isStrikethrough() ? 9 : 29));
      }
      return t2;
    }
    _nextCell(e, r, t2, a) {
      if (e.getWidth() === 0) return;
      let i = e.getChars() === "", n = this._diffStyle(e, this._cursorStyle);
      if (i ? !w(this._cursorStyle, e) : n.length > 0) {
        this._nullCellCount > 0 && (w(this._cursorStyle, this._backgroundCell) || (this._currentRow += `\x1B[${this._nullCellCount}X`), this._currentRow += `\x1B[${this._nullCellCount}C`, this._nullCellCount = 0), this._lastContentCursorRow = this._lastCursorRow = t2, this._lastContentCursorCol = this._lastCursorCol = a, this._currentRow += `\x1B[${n.join(";")}m`;
        let f = this._buffer.getLine(t2);
        f !== void 0 && (f.getCell(a, this._cursorStyle), this._cursorStyleRow = t2, this._cursorStyleCol = a);
      }
      i ? this._nullCellCount += e.getWidth() : (this._nullCellCount > 0 && (w(this._cursorStyle, this._backgroundCell) ? this._currentRow += `\x1B[${this._nullCellCount}C` : (this._currentRow += `\x1B[${this._nullCellCount}X`, this._currentRow += `\x1B[${this._nullCellCount}C`), this._nullCellCount = 0), this._currentRow += e.getChars(), this._lastContentCursorRow = this._lastCursorRow = t2, this._lastContentCursorCol = this._lastCursorCol = a + e.getWidth());
    }
    _serializeString(e) {
      let r = this._allRows.length;
      this._buffer.length - this._firstRow <= this._terminal.rows && (r = this._lastContentCursorRow + 1 - this._firstRow, this._lastCursorCol = this._lastContentCursorCol, this._lastCursorRow = this._lastContentCursorRow);
      let t2 = "";
      for (let i = 0; i < r; i++) t2 += this._allRows[i], i + 1 < r && (t2 += this._allRowSeparators[i]);
      if (!e) {
        let i = this._buffer.baseY + this._buffer.cursorY, n = this._buffer.cursorX, l = i !== this._lastCursorRow || n !== this._lastCursorCol, f = (c) => {
          c > 0 ? t2 += `\x1B[${c}C` : c < 0 && (t2 += `\x1B[${-c}D`);
        };
        l && (((c) => {
          c > 0 ? t2 += `\x1B[${c}B` : c < 0 && (t2 += `\x1B[${-c}A`);
        })(i - this._lastCursorRow), f(n - this._lastCursorCol));
      }
      let a = this._terminal._core._inputHandler._curAttrData, s15 = this._diffStyle(a, this._cursorStyle);
      return s15.length > 0 && (t2 += `\x1B[${s15.join(";")}m`), t2;
    }
  };
  var D = class {
    activate(o) {
      this._terminal = o;
    }
    _serializeBufferByScrollback(o, e, r) {
      let t2 = e.length, a = r === void 0 ? t2 : A(r + o.rows, 0, t2);
      return this._serializeBufferByRange(o, e, { start: t2 - a, end: t2 - 1 }, false);
    }
    _serializeBufferByRange(o, e, r, t2) {
      return new k(e, o).serialize({ start: { x: 0, y: typeof r.start == "number" ? r.start : r.start.line }, end: { x: o.cols, y: typeof r.end == "number" ? r.end : r.end.line } }, t2);
    }
    _serializeBufferAsHTML(o, e) {
      let r = o.buffer.active, t2 = new M(r, o, e), a = e.onlySelection ?? false, s15 = e.range;
      if (s15) return t2.serialize({ start: { x: s15.startCol, y: (typeof s15.startLine == "number", s15.startLine) }, end: { x: o.cols, y: (typeof s15.endLine == "number", s15.endLine) } });
      if (!a) {
        let n = r.length, l = e.scrollback, f = l === void 0 ? n : A(l + o.rows, 0, n);
        return t2.serialize({ start: { x: 0, y: n - f }, end: { x: o.cols, y: n - 1 } });
      }
      let i = this._terminal?.getSelectionPosition();
      return i !== void 0 ? t2.serialize({ start: { x: i.start.x, y: i.start.y }, end: { x: i.end.x, y: i.end.y } }) : "";
    }
    _serializeModes(o) {
      let e = "", r = o.modes;
      if (r.applicationCursorKeysMode && (e += "\x1B[?1h"), r.applicationKeypadMode && (e += "\x1B[?66h"), r.bracketedPasteMode && (e += "\x1B[?2004h"), r.insertMode && (e += "\x1B[4h"), r.originMode && (e += "\x1B[?6h"), r.reverseWraparoundMode && (e += "\x1B[?45h"), r.sendFocusMode && (e += "\x1B[?1004h"), r.wraparoundMode === false && (e += "\x1B[?7l"), r.mouseTrackingMode !== "none") switch (r.mouseTrackingMode) {
        case "x10":
          e += "\x1B[?9h";
          break;
        case "vt200":
          e += "\x1B[?1000h";
          break;
        case "drag":
          e += "\x1B[?1002h";
          break;
        case "any":
          e += "\x1B[?1003h";
          break;
      }
      return e;
    }
    serialize(o) {
      if (!this._terminal) throw new Error("Cannot use addon until it has been loaded");
      let e = o?.range ? this._serializeBufferByRange(this._terminal, this._terminal.buffer.normal, o.range, true) : this._serializeBufferByScrollback(this._terminal, this._terminal.buffer.normal, o?.scrollback);
      if (!o?.excludeAltBuffer && this._terminal.buffer.active.type === "alternate") {
        let r = this._serializeBufferByScrollback(this._terminal, this._terminal.buffer.alternate, void 0);
        e += `\x1B[?1049h\x1B[H${r}`;
      }
      return o?.excludeModes || (e += this._serializeModes(this._terminal)), e;
    }
    serializeAsHTML(o) {
      if (!this._terminal) throw new Error("Cannot use addon until it has been loaded");
      return this._serializeBufferAsHTML(this._terminal, o || {});
    }
    dispose() {
    }
  };
  var M = class extends S {
    constructor(e, r, t2) {
      super(e);
      this._terminal = r;
      this._options = t2;
      this._currentRow = "";
      this._htmlContent = "";
      r._core._themeService ? this._ansiColors = r._core._themeService.colors.ansi : this._ansiColors = E;
    }
    _padStart(e, r, t2) {
      return r = r >> 0, t2 = t2 ?? " ", e.length > r ? e : (r -= e.length, r > t2.length && (t2 += t2.repeat(r / t2.length)), t2.slice(0, r) + e);
    }
    _beforeSerialize(e, r, t2) {
      this._htmlContent += "<html><body><!--StartFragment--><pre>";
      let a = "#000000", s15 = "#ffffff";
      (this._options.includeGlobalBackground ?? false) && (a = this._terminal.options.theme?.foreground ?? "#ffffff", s15 = this._terminal.options.theme?.background ?? "#000000");
      let i = [];
      i.push("color: " + a + ";"), i.push("background-color: " + s15 + ";"), i.push("font-family: " + this._terminal.options.fontFamily + ";"), i.push("font-size: " + this._terminal.options.fontSize + "px;"), this._htmlContent += "<div style='" + i.join(" ") + "'>";
    }
    _afterSerialize() {
      this._htmlContent += "</div>", this._htmlContent += "</pre><!--EndFragment--></body></html>";
    }
    _rowEnd(e, r) {
      this._htmlContent += "<div><span>" + this._currentRow + "</span></div>", this._currentRow = "";
    }
    _getHexColor(e, r) {
      let t2 = r ? e.getFgColor() : e.getBgColor();
      if (r ? e.isFgRGB() : e.isBgRGB()) return "#" + [t2 >> 16 & 255, t2 >> 8 & 255, t2 & 255].map((s15) => this._padStart(s15.toString(16), 2, "0")).join("");
      if (r ? e.isFgPalette() : e.isBgPalette()) return this._ansiColors[t2].css;
    }
    _diffStyle(e, r) {
      let t2 = [], a = !T(e, r), s15 = !w(e, r), i = !z(e, r);
      if (a || s15 || i) {
        let n = this._getHexColor(e, true);
        n && t2.push("color: " + n + ";");
        let l = this._getHexColor(e, false);
        return l && t2.push("background-color: " + l + ";"), e.isInverse() && t2.push("color: #000000; background-color: #BFBFBF;"), e.isBold() && t2.push("font-weight: bold;"), e.isUnderline() && e.isOverline() ? t2.push("text-decoration: overline underline;") : e.isUnderline() ? t2.push("text-decoration: underline;") : e.isOverline() && t2.push("text-decoration: overline;"), e.isBlink() && t2.push("text-decoration: blink;"), e.isInvisible() && t2.push("visibility: hidden;"), e.isItalic() && t2.push("font-style: italic;"), e.isDim() && t2.push("opacity: 0.5;"), e.isStrikethrough() && t2.push("text-decoration: line-through;"), t2;
      }
    }
    _nextCell(e, r, t2, a) {
      if (e.getWidth() === 0) return;
      let i = e.getChars() === "", n = this._diffStyle(e, r);
      n && (this._currentRow += n.length === 0 ? "</span><span>" : "</span><span style='" + n.join(" ") + "'>"), i ? this._currentRow += " " : this._currentRow += O(e.getChars());
    }
    _serializeString() {
      return this._htmlContent;
    }
  };

  // node_modules/.pnpm/@xterm+xterm@6.0.0/node_modules/@xterm/xterm/lib/xterm.mjs
  var xterm_exports = {};
  __export(xterm_exports, {
    Terminal: () => Dl
  });
  var zs = Object.defineProperty;
  var Rl = Object.getOwnPropertyDescriptor;
  var Ll = (s15, t2) => {
    for (var e in t2) zs(s15, e, { get: t2[e], enumerable: true });
  };
  var M2 = (s15, t2, e, i) => {
    for (var r = i > 1 ? void 0 : i ? Rl(t2, e) : t2, n = s15.length - 1, o; n >= 0; n--) (o = s15[n]) && (r = (i ? o(t2, e, r) : o(r)) || r);
    return i && r && zs(t2, e, r), r;
  };
  var S2 = (s15, t2) => (e, i) => t2(e, i, s15);
  var Gs = "Terminal input";
  var mi = { get: () => Gs, set: (s15) => Gs = s15 };
  var $s = "Too much output to announce, navigate to rows manually to read";
  var _i = { get: () => $s, set: (s15) => $s = s15 };
  function Al(s15) {
    return s15.replace(/\r?\n/g, "\r");
  }
  function kl(s15, t2) {
    return t2 ? "\x1B[200~" + s15 + "\x1B[201~" : s15;
  }
  function Vs(s15, t2) {
    s15.clipboardData && s15.clipboardData.setData("text/plain", t2.selectionText), s15.preventDefault();
  }
  function qs(s15, t2, e, i) {
    if (s15.stopPropagation(), s15.clipboardData) {
      let r = s15.clipboardData.getData("text/plain");
      Cn(r, t2, e, i);
    }
  }
  function Cn(s15, t2, e, i) {
    s15 = Al(s15), s15 = kl(s15, e.decPrivateModes.bracketedPasteMode && i.rawOptions.ignoreBracketedPasteMode !== true), e.triggerDataEvent(s15, true), t2.value = "";
  }
  function Mn(s15, t2, e) {
    let i = e.getBoundingClientRect(), r = s15.clientX - i.left - 10, n = s15.clientY - i.top - 10;
    t2.style.width = "20px", t2.style.height = "20px", t2.style.left = `${r}px`, t2.style.top = `${n}px`, t2.style.zIndex = "1000", t2.focus();
  }
  function Pn(s15, t2, e, i, r) {
    Mn(s15, t2, e), r && i.rightClickSelect(s15), t2.value = i.selectionText, t2.select();
  }
  function Ce(s15) {
    return s15 > 65535 ? (s15 -= 65536, String.fromCharCode((s15 >> 10) + 55296) + String.fromCharCode(s15 % 1024 + 56320)) : String.fromCharCode(s15);
  }
  function It(s15, t2 = 0, e = s15.length) {
    let i = "";
    for (let r = t2; r < e; ++r) {
      let n = s15[r];
      n > 65535 ? (n -= 65536, i += String.fromCharCode((n >> 10) + 55296) + String.fromCharCode(n % 1024 + 56320)) : i += String.fromCharCode(n);
    }
    return i;
  }
  var er = class {
    constructor() {
      this._interim = 0;
    }
    clear() {
      this._interim = 0;
    }
    decode(t2, e) {
      let i = t2.length;
      if (!i) return 0;
      let r = 0, n = 0;
      if (this._interim) {
        let o = t2.charCodeAt(n++);
        56320 <= o && o <= 57343 ? e[r++] = (this._interim - 55296) * 1024 + o - 56320 + 65536 : (e[r++] = this._interim, e[r++] = o), this._interim = 0;
      }
      for (let o = n; o < i; ++o) {
        let l = t2.charCodeAt(o);
        if (55296 <= l && l <= 56319) {
          if (++o >= i) return this._interim = l, r;
          let a = t2.charCodeAt(o);
          56320 <= a && a <= 57343 ? e[r++] = (l - 55296) * 1024 + a - 56320 + 65536 : (e[r++] = l, e[r++] = a);
          continue;
        }
        l !== 65279 && (e[r++] = l);
      }
      return r;
    }
  };
  var tr = class {
    constructor() {
      this.interim = new Uint8Array(3);
    }
    clear() {
      this.interim.fill(0);
    }
    decode(t2, e) {
      let i = t2.length;
      if (!i) return 0;
      let r = 0, n, o, l, a, u = 0, h2 = 0;
      if (this.interim[0]) {
        let _2 = false, p2 = this.interim[0];
        p2 &= (p2 & 224) === 192 ? 31 : (p2 & 240) === 224 ? 15 : 7;
        let m2 = 0, f;
        for (; (f = this.interim[++m2] & 63) && m2 < 4; ) p2 <<= 6, p2 |= f;
        let A2 = (this.interim[0] & 224) === 192 ? 2 : (this.interim[0] & 240) === 224 ? 3 : 4, R = A2 - m2;
        for (; h2 < R; ) {
          if (h2 >= i) return 0;
          if (f = t2[h2++], (f & 192) !== 128) {
            h2--, _2 = true;
            break;
          } else this.interim[m2++] = f, p2 <<= 6, p2 |= f & 63;
        }
        _2 || (A2 === 2 ? p2 < 128 ? h2-- : e[r++] = p2 : A2 === 3 ? p2 < 2048 || p2 >= 55296 && p2 <= 57343 || p2 === 65279 || (e[r++] = p2) : p2 < 65536 || p2 > 1114111 || (e[r++] = p2)), this.interim.fill(0);
      }
      let c = i - 4, d = h2;
      for (; d < i; ) {
        for (; d < c && !((n = t2[d]) & 128) && !((o = t2[d + 1]) & 128) && !((l = t2[d + 2]) & 128) && !((a = t2[d + 3]) & 128); ) e[r++] = n, e[r++] = o, e[r++] = l, e[r++] = a, d += 4;
        if (n = t2[d++], n < 128) e[r++] = n;
        else if ((n & 224) === 192) {
          if (d >= i) return this.interim[0] = n, r;
          if (o = t2[d++], (o & 192) !== 128) {
            d--;
            continue;
          }
          if (u = (n & 31) << 6 | o & 63, u < 128) {
            d--;
            continue;
          }
          e[r++] = u;
        } else if ((n & 240) === 224) {
          if (d >= i) return this.interim[0] = n, r;
          if (o = t2[d++], (o & 192) !== 128) {
            d--;
            continue;
          }
          if (d >= i) return this.interim[0] = n, this.interim[1] = o, r;
          if (l = t2[d++], (l & 192) !== 128) {
            d--;
            continue;
          }
          if (u = (n & 15) << 12 | (o & 63) << 6 | l & 63, u < 2048 || u >= 55296 && u <= 57343 || u === 65279) continue;
          e[r++] = u;
        } else if ((n & 248) === 240) {
          if (d >= i) return this.interim[0] = n, r;
          if (o = t2[d++], (o & 192) !== 128) {
            d--;
            continue;
          }
          if (d >= i) return this.interim[0] = n, this.interim[1] = o, r;
          if (l = t2[d++], (l & 192) !== 128) {
            d--;
            continue;
          }
          if (d >= i) return this.interim[0] = n, this.interim[1] = o, this.interim[2] = l, r;
          if (a = t2[d++], (a & 192) !== 128) {
            d--;
            continue;
          }
          if (u = (n & 7) << 18 | (o & 63) << 12 | (l & 63) << 6 | a & 63, u < 65536 || u > 1114111) continue;
          e[r++] = u;
        }
      }
      return r;
    }
  };
  var ir = "";
  var we = " ";
  var De = class s {
    constructor() {
      this.fg = 0;
      this.bg = 0;
      this.extended = new rt();
    }
    static toColorRGB(t2) {
      return [t2 >>> 16 & 255, t2 >>> 8 & 255, t2 & 255];
    }
    static fromColorRGB(t2) {
      return (t2[0] & 255) << 16 | (t2[1] & 255) << 8 | t2[2] & 255;
    }
    clone() {
      let t2 = new s();
      return t2.fg = this.fg, t2.bg = this.bg, t2.extended = this.extended.clone(), t2;
    }
    isInverse() {
      return this.fg & 67108864;
    }
    isBold() {
      return this.fg & 134217728;
    }
    isUnderline() {
      return this.hasExtendedAttrs() && this.extended.underlineStyle !== 0 ? 1 : this.fg & 268435456;
    }
    isBlink() {
      return this.fg & 536870912;
    }
    isInvisible() {
      return this.fg & 1073741824;
    }
    isItalic() {
      return this.bg & 67108864;
    }
    isDim() {
      return this.bg & 134217728;
    }
    isStrikethrough() {
      return this.fg & 2147483648;
    }
    isProtected() {
      return this.bg & 536870912;
    }
    isOverline() {
      return this.bg & 1073741824;
    }
    getFgColorMode() {
      return this.fg & 50331648;
    }
    getBgColorMode() {
      return this.bg & 50331648;
    }
    isFgRGB() {
      return (this.fg & 50331648) === 50331648;
    }
    isBgRGB() {
      return (this.bg & 50331648) === 50331648;
    }
    isFgPalette() {
      return (this.fg & 50331648) === 16777216 || (this.fg & 50331648) === 33554432;
    }
    isBgPalette() {
      return (this.bg & 50331648) === 16777216 || (this.bg & 50331648) === 33554432;
    }
    isFgDefault() {
      return (this.fg & 50331648) === 0;
    }
    isBgDefault() {
      return (this.bg & 50331648) === 0;
    }
    isAttributeDefault() {
      return this.fg === 0 && this.bg === 0;
    }
    getFgColor() {
      switch (this.fg & 50331648) {
        case 16777216:
        case 33554432:
          return this.fg & 255;
        case 50331648:
          return this.fg & 16777215;
        default:
          return -1;
      }
    }
    getBgColor() {
      switch (this.bg & 50331648) {
        case 16777216:
        case 33554432:
          return this.bg & 255;
        case 50331648:
          return this.bg & 16777215;
        default:
          return -1;
      }
    }
    hasExtendedAttrs() {
      return this.bg & 268435456;
    }
    updateExtended() {
      this.extended.isEmpty() ? this.bg &= -268435457 : this.bg |= 268435456;
    }
    getUnderlineColor() {
      if (this.bg & 268435456 && ~this.extended.underlineColor) switch (this.extended.underlineColor & 50331648) {
        case 16777216:
        case 33554432:
          return this.extended.underlineColor & 255;
        case 50331648:
          return this.extended.underlineColor & 16777215;
        default:
          return this.getFgColor();
      }
      return this.getFgColor();
    }
    getUnderlineColorMode() {
      return this.bg & 268435456 && ~this.extended.underlineColor ? this.extended.underlineColor & 50331648 : this.getFgColorMode();
    }
    isUnderlineColorRGB() {
      return this.bg & 268435456 && ~this.extended.underlineColor ? (this.extended.underlineColor & 50331648) === 50331648 : this.isFgRGB();
    }
    isUnderlineColorPalette() {
      return this.bg & 268435456 && ~this.extended.underlineColor ? (this.extended.underlineColor & 50331648) === 16777216 || (this.extended.underlineColor & 50331648) === 33554432 : this.isFgPalette();
    }
    isUnderlineColorDefault() {
      return this.bg & 268435456 && ~this.extended.underlineColor ? (this.extended.underlineColor & 50331648) === 0 : this.isFgDefault();
    }
    getUnderlineStyle() {
      return this.fg & 268435456 ? this.bg & 268435456 ? this.extended.underlineStyle : 1 : 0;
    }
    getUnderlineVariantOffset() {
      return this.extended.underlineVariantOffset;
    }
  };
  var rt = class s2 {
    constructor(t2 = 0, e = 0) {
      this._ext = 0;
      this._urlId = 0;
      this._ext = t2, this._urlId = e;
    }
    get ext() {
      return this._urlId ? this._ext & -469762049 | this.underlineStyle << 26 : this._ext;
    }
    set ext(t2) {
      this._ext = t2;
    }
    get underlineStyle() {
      return this._urlId ? 5 : (this._ext & 469762048) >> 26;
    }
    set underlineStyle(t2) {
      this._ext &= -469762049, this._ext |= t2 << 26 & 469762048;
    }
    get underlineColor() {
      return this._ext & 67108863;
    }
    set underlineColor(t2) {
      this._ext &= -67108864, this._ext |= t2 & 67108863;
    }
    get urlId() {
      return this._urlId;
    }
    set urlId(t2) {
      this._urlId = t2;
    }
    get underlineVariantOffset() {
      let t2 = (this._ext & 3758096384) >> 29;
      return t2 < 0 ? t2 ^ 4294967288 : t2;
    }
    set underlineVariantOffset(t2) {
      this._ext &= 536870911, this._ext |= t2 << 29 & 3758096384;
    }
    clone() {
      return new s2(this._ext, this._urlId);
    }
    isEmpty() {
      return this.underlineStyle === 0 && this._urlId === 0;
    }
  };
  var q = class s3 extends De {
    constructor() {
      super(...arguments);
      this.content = 0;
      this.fg = 0;
      this.bg = 0;
      this.extended = new rt();
      this.combinedData = "";
    }
    static fromCharData(e) {
      let i = new s3();
      return i.setFromCharData(e), i;
    }
    isCombined() {
      return this.content & 2097152;
    }
    getWidth() {
      return this.content >> 22;
    }
    getChars() {
      return this.content & 2097152 ? this.combinedData : this.content & 2097151 ? Ce(this.content & 2097151) : "";
    }
    getCode() {
      return this.isCombined() ? this.combinedData.charCodeAt(this.combinedData.length - 1) : this.content & 2097151;
    }
    setFromCharData(e) {
      this.fg = e[0], this.bg = 0;
      let i = false;
      if (e[1].length > 2) i = true;
      else if (e[1].length === 2) {
        let r = e[1].charCodeAt(0);
        if (55296 <= r && r <= 56319) {
          let n = e[1].charCodeAt(1);
          56320 <= n && n <= 57343 ? this.content = (r - 55296) * 1024 + n - 56320 + 65536 | e[2] << 22 : i = true;
        } else i = true;
      } else this.content = e[1].charCodeAt(0) | e[2] << 22;
      i && (this.combinedData = e[1], this.content = 2097152 | e[2] << 22);
    }
    getAsCharData() {
      return [this.fg, this.getChars(), this.getWidth(), this.getCode()];
    }
  };
  var js = "di$target";
  var Hn = "di$dependencies";
  var Fn = /* @__PURE__ */ new Map();
  function Xs(s15) {
    return s15[Hn] || [];
  }
  function ie(s15) {
    if (Fn.has(s15)) return Fn.get(s15);
    let t2 = function(e, i, r) {
      if (arguments.length !== 3) throw new Error("@IServiceName-decorator can only be used to decorate a parameter");
      Pl(t2, e, r);
    };
    return t2._id = s15, Fn.set(s15, t2), t2;
  }
  function Pl(s15, t2, e) {
    t2[js] === t2 ? t2[Hn].push({ id: s15, index: e }) : (t2[Hn] = [{ id: s15, index: e }], t2[js] = t2);
  }
  var F2 = ie("BufferService");
  var rr = ie("CoreMouseService");
  var ge = ie("CoreService");
  var Zs = ie("CharsetService");
  var xt = ie("InstantiationService");
  var nr = ie("LogService");
  var H = ie("OptionsService");
  var sr = ie("OscLinkService");
  var Js = ie("UnicodeService");
  var Be = ie("DecorationService");
  var wt = class {
    constructor(t2, e, i) {
      this._bufferService = t2;
      this._optionsService = e;
      this._oscLinkService = i;
    }
    provideLinks(t2, e) {
      let i = this._bufferService.buffer.lines.get(t2 - 1);
      if (!i) {
        e(void 0);
        return;
      }
      let r = [], n = this._optionsService.rawOptions.linkHandler, o = new q(), l = i.getTrimmedLength(), a = -1, u = -1, h2 = false;
      for (let c = 0; c < l; c++) if (!(u === -1 && !i.hasContent(c))) {
        if (i.loadCell(c, o), o.hasExtendedAttrs() && o.extended.urlId) if (u === -1) {
          u = c, a = o.extended.urlId;
          continue;
        } else h2 = o.extended.urlId !== a;
        else u !== -1 && (h2 = true);
        if (h2 || u !== -1 && c === l - 1) {
          let d = this._oscLinkService.getLinkData(a)?.uri;
          if (d) {
            let _2 = { start: { x: u + 1, y: t2 }, end: { x: c + (!h2 && c === l - 1 ? 1 : 0), y: t2 } }, p2 = false;
            if (!n?.allowNonHttpProtocols) try {
              let m2 = new URL(d);
              ["http:", "https:"].includes(m2.protocol) || (p2 = true);
            } catch {
              p2 = true;
            }
            p2 || r.push({ text: d, range: _2, activate: (m2, f) => n ? n.activate(m2, f, _2) : Ol(m2, f), hover: (m2, f) => n?.hover?.(m2, f, _2), leave: (m2, f) => n?.leave?.(m2, f, _2) });
          }
          h2 = false, o.hasExtendedAttrs() && o.extended.urlId ? (u = c, a = o.extended.urlId) : (u = -1, a = -1);
        }
      }
      e(r);
    }
  };
  wt = M2([S2(0, F2), S2(1, H), S2(2, sr)], wt);
  function Ol(s15, t2) {
    if (confirm(`Do you want to navigate to ${t2}?

WARNING: This link could potentially be dangerous`)) {
      let i = window.open();
      if (i) {
        try {
          i.opener = null;
        } catch {
        }
        i.location.href = t2;
      } else console.warn("Opening link blocked as opener could not be cleared");
    }
  }
  var nt = ie("CharSizeService");
  var ae = ie("CoreBrowserService");
  var Dt = ie("MouseService");
  var ce = ie("RenderService");
  var Qs = ie("SelectionService");
  var or = ie("CharacterJoinerService");
  var Re = ie("ThemeService");
  var lr = ie("LinkProviderService");
  var Wn = class {
    constructor() {
      this.listeners = [], this.unexpectedErrorHandler = function(t2) {
        setTimeout(() => {
          throw t2.stack ? ar.isErrorNoTelemetry(t2) ? new ar(t2.message + `

` + t2.stack) : new Error(t2.message + `

` + t2.stack) : t2;
        }, 0);
      };
    }
    addListener(t2) {
      return this.listeners.push(t2), () => {
        this._removeListener(t2);
      };
    }
    emit(t2) {
      this.listeners.forEach((e) => {
        e(t2);
      });
    }
    _removeListener(t2) {
      this.listeners.splice(this.listeners.indexOf(t2), 1);
    }
    setUnexpectedErrorHandler(t2) {
      this.unexpectedErrorHandler = t2;
    }
    getUnexpectedErrorHandler() {
      return this.unexpectedErrorHandler;
    }
    onUnexpectedError(t2) {
      this.unexpectedErrorHandler(t2), this.emit(t2);
    }
    onUnexpectedExternalError(t2) {
      this.unexpectedErrorHandler(t2);
    }
  };
  var Bl = new Wn();
  function Lt(s15) {
    Nl(s15) || Bl.onUnexpectedError(s15);
  }
  var Un = "Canceled";
  function Nl(s15) {
    return s15 instanceof bi ? true : s15 instanceof Error && s15.name === Un && s15.message === Un;
  }
  var bi = class extends Error {
    constructor() {
      super(Un), this.name = this.message;
    }
  };
  function eo(s15) {
    return s15 ? new Error(`Illegal argument: ${s15}`) : new Error("Illegal argument");
  }
  var ar = class s4 extends Error {
    constructor(t2) {
      super(t2), this.name = "CodeExpectedError";
    }
    static fromError(t2) {
      if (t2 instanceof s4) return t2;
      let e = new s4();
      return e.message = t2.message, e.stack = t2.stack, e;
    }
    static isErrorNoTelemetry(t2) {
      return t2.name === "CodeExpectedError";
    }
  };
  var Rt = class s5 extends Error {
    constructor(t2) {
      super(t2 || "An unexpected bug occurred."), Object.setPrototypeOf(this, s5.prototype);
    }
  };
  function Fl(s15, t2, e = 0, i = s15.length) {
    let r = e, n = i;
    for (; r < n; ) {
      let o = Math.floor((r + n) / 2);
      t2(s15[o]) ? r = o + 1 : n = o;
    }
    return r - 1;
  }
  var cr = class cr2 {
    constructor(t2) {
      this._array = t2;
      this._findLastMonotonousLastIdx = 0;
    }
    findLastMonotonous(t2) {
      if (cr2.assertInvariants) {
        if (this._prevFindLastPredicate) {
          for (let i of this._array) if (this._prevFindLastPredicate(i) && !t2(i)) throw new Error("MonotonousArray: current predicate must be weaker than (or equal to) the previous predicate.");
        }
        this._prevFindLastPredicate = t2;
      }
      let e = Fl(this._array, t2, this._findLastMonotonousLastIdx);
      return this._findLastMonotonousLastIdx = e + 1, e === -1 ? void 0 : this._array[e];
    }
  };
  cr.assertInvariants = false;
  function Se(s15, t2 = 0) {
    return s15[s15.length - (1 + t2)];
  }
  var ro;
  ((l) => {
    function s15(a) {
      return a < 0;
    }
    l.isLessThan = s15;
    function t2(a) {
      return a <= 0;
    }
    l.isLessThanOrEqual = t2;
    function e(a) {
      return a > 0;
    }
    l.isGreaterThan = e;
    function i(a) {
      return a === 0;
    }
    l.isNeitherLessOrGreaterThan = i, l.greaterThan = 1, l.lessThan = -1, l.neitherLessOrGreaterThan = 0;
  })(ro ||= {});
  function no(s15, t2) {
    return (e, i) => t2(s15(e), s15(i));
  }
  var so = (s15, t2) => s15 - t2;
  var At = class At2 {
    constructor(t2) {
      this.iterate = t2;
    }
    forEach(t2) {
      this.iterate((e) => (t2(e), true));
    }
    toArray() {
      let t2 = [];
      return this.iterate((e) => (t2.push(e), true)), t2;
    }
    filter(t2) {
      return new At2((e) => this.iterate((i) => t2(i) ? e(i) : true));
    }
    map(t2) {
      return new At2((e) => this.iterate((i) => e(t2(i))));
    }
    some(t2) {
      let e = false;
      return this.iterate((i) => (e = t2(i), !e)), e;
    }
    findFirst(t2) {
      let e;
      return this.iterate((i) => t2(i) ? (e = i, false) : true), e;
    }
    findLast(t2) {
      let e;
      return this.iterate((i) => (t2(i) && (e = i), true)), e;
    }
    findLastMaxBy(t2) {
      let e, i = true;
      return this.iterate((r) => ((i || ro.isGreaterThan(t2(r, e))) && (i = false, e = r), true)), e;
    }
  };
  At.empty = new At((t2) => {
  });
  function co(s15, t2) {
    let e = /* @__PURE__ */ Object.create(null);
    for (let i of s15) {
      let r = t2(i), n = e[r];
      n || (n = e[r] = []), n.push(i);
    }
    return e;
  }
  var lo;
  var ao;
  var oo = class {
    constructor(t2, e) {
      this.toKey = e;
      this._map = /* @__PURE__ */ new Map();
      this[lo] = "SetWithKey";
      for (let i of t2) this.add(i);
    }
    get size() {
      return this._map.size;
    }
    add(t2) {
      let e = this.toKey(t2);
      return this._map.set(e, t2), this;
    }
    delete(t2) {
      return this._map.delete(this.toKey(t2));
    }
    has(t2) {
      return this._map.has(this.toKey(t2));
    }
    *entries() {
      for (let t2 of this._map.values()) yield [t2, t2];
    }
    keys() {
      return this.values();
    }
    *values() {
      for (let t2 of this._map.values()) yield t2;
    }
    clear() {
      this._map.clear();
    }
    forEach(t2, e) {
      this._map.forEach((i) => t2.call(e, i, i, this));
    }
    [(ao = Symbol.iterator, lo = Symbol.toStringTag, ao)]() {
      return this.values();
    }
  };
  var ur = class {
    constructor() {
      this.map = /* @__PURE__ */ new Map();
    }
    add(t2, e) {
      let i = this.map.get(t2);
      i || (i = /* @__PURE__ */ new Set(), this.map.set(t2, i)), i.add(e);
    }
    delete(t2, e) {
      let i = this.map.get(t2);
      i && (i.delete(e), i.size === 0 && this.map.delete(t2));
    }
    forEach(t2, e) {
      let i = this.map.get(t2);
      i && i.forEach(e);
    }
    get(t2) {
      let e = this.map.get(t2);
      return e || /* @__PURE__ */ new Set();
    }
  };
  function Kn(s15, t2) {
    let e = this, i = false, r;
    return function() {
      if (i) return r;
      if (i = true, t2) try {
        r = s15.apply(e, arguments);
      } finally {
        t2();
      }
      else r = s15.apply(e, arguments);
      return r;
    };
  }
  var zn;
  ((O2) => {
    function s15(I2) {
      return I2 && typeof I2 == "object" && typeof I2[Symbol.iterator] == "function";
    }
    O2.is = s15;
    let t2 = Object.freeze([]);
    function e() {
      return t2;
    }
    O2.empty = e;
    function* i(I2) {
      yield I2;
    }
    O2.single = i;
    function r(I2) {
      return s15(I2) ? I2 : i(I2);
    }
    O2.wrap = r;
    function n(I2) {
      return I2 || t2;
    }
    O2.from = n;
    function* o(I2) {
      for (let k2 = I2.length - 1; k2 >= 0; k2--) yield I2[k2];
    }
    O2.reverse = o;
    function l(I2) {
      return !I2 || I2[Symbol.iterator]().next().done === true;
    }
    O2.isEmpty = l;
    function a(I2) {
      return I2[Symbol.iterator]().next().value;
    }
    O2.first = a;
    function u(I2, k2) {
      let P = 0;
      for (let oe of I2) if (k2(oe, P++)) return true;
      return false;
    }
    O2.some = u;
    function h2(I2, k2) {
      for (let P of I2) if (k2(P)) return P;
    }
    O2.find = h2;
    function* c(I2, k2) {
      for (let P of I2) k2(P) && (yield P);
    }
    O2.filter = c;
    function* d(I2, k2) {
      let P = 0;
      for (let oe of I2) yield k2(oe, P++);
    }
    O2.map = d;
    function* _2(I2, k2) {
      let P = 0;
      for (let oe of I2) yield* k2(oe, P++);
    }
    O2.flatMap = _2;
    function* p2(...I2) {
      for (let k2 of I2) yield* k2;
    }
    O2.concat = p2;
    function m2(I2, k2, P) {
      let oe = P;
      for (let Me of I2) oe = k2(oe, Me);
      return oe;
    }
    O2.reduce = m2;
    function* f(I2, k2, P = I2.length) {
      for (k2 < 0 && (k2 += I2.length), P < 0 ? P += I2.length : P > I2.length && (P = I2.length); k2 < P; k2++) yield I2[k2];
    }
    O2.slice = f;
    function A2(I2, k2 = Number.POSITIVE_INFINITY) {
      let P = [];
      if (k2 === 0) return [P, I2];
      let oe = I2[Symbol.iterator]();
      for (let Me = 0; Me < k2; Me++) {
        let Pe = oe.next();
        if (Pe.done) return [P, O2.empty()];
        P.push(Pe.value);
      }
      return [P, { [Symbol.iterator]() {
        return oe;
      } }];
    }
    O2.consume = A2;
    async function R(I2) {
      let k2 = [];
      for await (let P of I2) k2.push(P);
      return Promise.resolve(k2);
    }
    O2.asyncToArray = R;
  })(zn ||= {});
  var Wl = false;
  var dt = null;
  var hr = class hr2 {
    constructor() {
      this.livingDisposables = /* @__PURE__ */ new Map();
    }
    getDisposableData(t2) {
      let e = this.livingDisposables.get(t2);
      return e || (e = { parent: null, source: null, isSingleton: false, value: t2, idx: hr2.idx++ }, this.livingDisposables.set(t2, e)), e;
    }
    trackDisposable(t2) {
      let e = this.getDisposableData(t2);
      e.source || (e.source = new Error().stack);
    }
    setParent(t2, e) {
      let i = this.getDisposableData(t2);
      i.parent = e;
    }
    markAsDisposed(t2) {
      this.livingDisposables.delete(t2);
    }
    markAsSingleton(t2) {
      this.getDisposableData(t2).isSingleton = true;
    }
    getRootParent(t2, e) {
      let i = e.get(t2);
      if (i) return i;
      let r = t2.parent ? this.getRootParent(this.getDisposableData(t2.parent), e) : t2;
      return e.set(t2, r), r;
    }
    getTrackedDisposables() {
      let t2 = /* @__PURE__ */ new Map();
      return [...this.livingDisposables.entries()].filter(([, i]) => i.source !== null && !this.getRootParent(i, t2).isSingleton).flatMap(([i]) => i);
    }
    computeLeakingDisposables(t2 = 10, e) {
      let i;
      if (e) i = e;
      else {
        let a = /* @__PURE__ */ new Map(), u = [...this.livingDisposables.values()].filter((c) => c.source !== null && !this.getRootParent(c, a).isSingleton);
        if (u.length === 0) return;
        let h2 = new Set(u.map((c) => c.value));
        if (i = u.filter((c) => !(c.parent && h2.has(c.parent))), i.length === 0) throw new Error("There are cyclic diposable chains!");
      }
      if (!i) return;
      function r(a) {
        function u(c, d) {
          for (; c.length > 0 && d.some((_2) => typeof _2 == "string" ? _2 === c[0] : c[0].match(_2)); ) c.shift();
        }
        let h2 = a.source.split(`
`).map((c) => c.trim().replace("at ", "")).filter((c) => c !== "");
        return u(h2, ["Error", /^trackDisposable \(.*\)$/, /^DisposableTracker.trackDisposable \(.*\)$/]), h2.reverse();
      }
      let n = new ur();
      for (let a of i) {
        let u = r(a);
        for (let h2 = 0; h2 <= u.length; h2++) n.add(u.slice(0, h2).join(`
`), a);
      }
      i.sort(no((a) => a.idx, so));
      let o = "", l = 0;
      for (let a of i.slice(0, t2)) {
        l++;
        let u = r(a), h2 = [];
        for (let c = 0; c < u.length; c++) {
          let d = u[c];
          d = `(shared with ${n.get(u.slice(0, c + 1).join(`
`)).size}/${i.length} leaks) at ${d}`;
          let p2 = n.get(u.slice(0, c).join(`
`)), m2 = co([...p2].map((f) => r(f)[c]), (f) => f);
          delete m2[u[c]];
          for (let [f, A2] of Object.entries(m2)) h2.unshift(`    - stacktraces of ${A2.length} other leaks continue with ${f}`);
          h2.unshift(d);
        }
        o += `


==================== Leaking disposable ${l}/${i.length}: ${a.value.constructor.name} ====================
${h2.join(`
`)}
============================================================

`;
      }
      return i.length > t2 && (o += `


... and ${i.length - t2} more leaking disposables

`), { leaks: i, details: o };
    }
  };
  hr.idx = 0;
  function Ul(s15) {
    dt = s15;
  }
  if (Wl) {
    let s15 = "__is_disposable_tracked__";
    Ul(new class {
      trackDisposable(t2) {
        let e = new Error("Potentially leaked disposable").stack;
        setTimeout(() => {
          t2[s15] || console.log(e);
        }, 3e3);
      }
      setParent(t2, e) {
        if (t2 && t2 !== D2.None) try {
          t2[s15] = true;
        } catch {
        }
      }
      markAsDisposed(t2) {
        if (t2 && t2 !== D2.None) try {
          t2[s15] = true;
        } catch {
        }
      }
      markAsSingleton(t2) {
      }
    }());
  }
  function fr(s15) {
    return dt?.trackDisposable(s15), s15;
  }
  function pr(s15) {
    dt?.markAsDisposed(s15);
  }
  function vi(s15, t2) {
    dt?.setParent(s15, t2);
  }
  function Kl(s15, t2) {
    if (dt) for (let e of s15) dt.setParent(e, t2);
  }
  function Gn(s15) {
    return dt?.markAsSingleton(s15), s15;
  }
  function Ne(s15) {
    if (zn.is(s15)) {
      let t2 = [];
      for (let e of s15) if (e) try {
        e.dispose();
      } catch (i) {
        t2.push(i);
      }
      if (t2.length === 1) throw t2[0];
      if (t2.length > 1) throw new AggregateError(t2, "Encountered errors while disposing of store");
      return Array.isArray(s15) ? [] : s15;
    } else if (s15) return s15.dispose(), s15;
  }
  function ho(...s15) {
    let t2 = C(() => Ne(s15));
    return Kl(s15, t2), t2;
  }
  function C(s15) {
    let t2 = fr({ dispose: Kn(() => {
      pr(t2), s15();
    }) });
    return t2;
  }
  var dr = class dr2 {
    constructor() {
      this._toDispose = /* @__PURE__ */ new Set();
      this._isDisposed = false;
      fr(this);
    }
    dispose() {
      this._isDisposed || (pr(this), this._isDisposed = true, this.clear());
    }
    get isDisposed() {
      return this._isDisposed;
    }
    clear() {
      if (this._toDispose.size !== 0) try {
        Ne(this._toDispose);
      } finally {
        this._toDispose.clear();
      }
    }
    add(t2) {
      if (!t2) return t2;
      if (t2 === this) throw new Error("Cannot register a disposable on itself!");
      return vi(t2, this), this._isDisposed ? dr2.DISABLE_DISPOSED_WARNING || console.warn(new Error("Trying to add a disposable to a DisposableStore that has already been disposed of. The added object will be leaked!").stack) : this._toDispose.add(t2), t2;
    }
    delete(t2) {
      if (t2) {
        if (t2 === this) throw new Error("Cannot dispose a disposable on itself!");
        this._toDispose.delete(t2), t2.dispose();
      }
    }
    deleteAndLeak(t2) {
      t2 && this._toDispose.has(t2) && (this._toDispose.delete(t2), vi(t2, null));
    }
  };
  dr.DISABLE_DISPOSED_WARNING = false;
  var Ee = dr;
  var D2 = class {
    constructor() {
      this._store = new Ee();
      fr(this), vi(this._store, this);
    }
    dispose() {
      pr(this), this._store.dispose();
    }
    _register(t2) {
      if (t2 === this) throw new Error("Cannot register a disposable on itself!");
      return this._store.add(t2);
    }
  };
  D2.None = Object.freeze({ dispose() {
  } });
  var ye = class {
    constructor() {
      this._isDisposed = false;
      fr(this);
    }
    get value() {
      return this._isDisposed ? void 0 : this._value;
    }
    set value(t2) {
      this._isDisposed || t2 === this._value || (this._value?.dispose(), t2 && vi(t2, this), this._value = t2);
    }
    clear() {
      this.value = void 0;
    }
    dispose() {
      this._isDisposed = true, pr(this), this._value?.dispose(), this._value = void 0;
    }
    clearAndLeak() {
      let t2 = this._value;
      return this._value = void 0, t2 && vi(t2, null), t2;
    }
  };
  var fe = typeof window == "object" ? window : globalThis;
  var kt = class kt2 {
    constructor(t2) {
      this.element = t2, this.next = kt2.Undefined, this.prev = kt2.Undefined;
    }
  };
  kt.Undefined = new kt(void 0);
  var G = kt;
  var Ct = class {
    constructor() {
      this._first = G.Undefined;
      this._last = G.Undefined;
      this._size = 0;
    }
    get size() {
      return this._size;
    }
    isEmpty() {
      return this._first === G.Undefined;
    }
    clear() {
      let t2 = this._first;
      for (; t2 !== G.Undefined; ) {
        let e = t2.next;
        t2.prev = G.Undefined, t2.next = G.Undefined, t2 = e;
      }
      this._first = G.Undefined, this._last = G.Undefined, this._size = 0;
    }
    unshift(t2) {
      return this._insert(t2, false);
    }
    push(t2) {
      return this._insert(t2, true);
    }
    _insert(t2, e) {
      let i = new G(t2);
      if (this._first === G.Undefined) this._first = i, this._last = i;
      else if (e) {
        let n = this._last;
        this._last = i, i.prev = n, n.next = i;
      } else {
        let n = this._first;
        this._first = i, i.next = n, n.prev = i;
      }
      this._size += 1;
      let r = false;
      return () => {
        r || (r = true, this._remove(i));
      };
    }
    shift() {
      if (this._first !== G.Undefined) {
        let t2 = this._first.element;
        return this._remove(this._first), t2;
      }
    }
    pop() {
      if (this._last !== G.Undefined) {
        let t2 = this._last.element;
        return this._remove(this._last), t2;
      }
    }
    _remove(t2) {
      if (t2.prev !== G.Undefined && t2.next !== G.Undefined) {
        let e = t2.prev;
        e.next = t2.next, t2.next.prev = e;
      } else t2.prev === G.Undefined && t2.next === G.Undefined ? (this._first = G.Undefined, this._last = G.Undefined) : t2.next === G.Undefined ? (this._last = this._last.prev, this._last.next = G.Undefined) : t2.prev === G.Undefined && (this._first = this._first.next, this._first.prev = G.Undefined);
      this._size -= 1;
    }
    *[Symbol.iterator]() {
      let t2 = this._first;
      for (; t2 !== G.Undefined; ) yield t2.element, t2 = t2.next;
    }
  };
  var zl = globalThis.performance && typeof globalThis.performance.now == "function";
  var mr = class s6 {
    static create(t2) {
      return new s6(t2);
    }
    constructor(t2) {
      this._now = zl && t2 === false ? Date.now : globalThis.performance.now.bind(globalThis.performance), this._startTime = this._now(), this._stopTime = -1;
    }
    stop() {
      this._stopTime = this._now();
    }
    reset() {
      this._startTime = this._now(), this._stopTime = -1;
    }
    elapsed() {
      return this._stopTime !== -1 ? this._stopTime - this._startTime : this._now() - this._startTime;
    }
  };
  var Gl = false;
  var fo = false;
  var $l = false;
  var $2;
  ((Qe) => {
    Qe.None = () => D2.None;
    function t2(y2) {
      if ($l) {
        let { onDidAddListener: T2 } = y2, g2 = gi.create(), w2 = 0;
        y2.onDidAddListener = () => {
          ++w2 === 2 && (console.warn("snapshotted emitter LIKELY used public and SHOULD HAVE BEEN created with DisposableStore. snapshotted here"), g2.print()), T2?.();
        };
      }
    }
    function e(y2, T2) {
      return d(y2, () => {
      }, 0, void 0, true, void 0, T2);
    }
    Qe.defer = e;
    function i(y2) {
      return (T2, g2 = null, w2) => {
        let E2 = false, x;
        return x = y2((N) => {
          if (!E2) return x ? x.dispose() : E2 = true, T2.call(g2, N);
        }, null, w2), E2 && x.dispose(), x;
      };
    }
    Qe.once = i;
    function r(y2, T2, g2) {
      return h2((w2, E2 = null, x) => y2((N) => w2.call(E2, T2(N)), null, x), g2);
    }
    Qe.map = r;
    function n(y2, T2, g2) {
      return h2((w2, E2 = null, x) => y2((N) => {
        T2(N), w2.call(E2, N);
      }, null, x), g2);
    }
    Qe.forEach = n;
    function o(y2, T2, g2) {
      return h2((w2, E2 = null, x) => y2((N) => T2(N) && w2.call(E2, N), null, x), g2);
    }
    Qe.filter = o;
    function l(y2) {
      return y2;
    }
    Qe.signal = l;
    function a(...y2) {
      return (T2, g2 = null, w2) => {
        let E2 = ho(...y2.map((x) => x((N) => T2.call(g2, N))));
        return c(E2, w2);
      };
    }
    Qe.any = a;
    function u(y2, T2, g2, w2) {
      let E2 = g2;
      return r(y2, (x) => (E2 = T2(E2, x), E2), w2);
    }
    Qe.reduce = u;
    function h2(y2, T2) {
      let g2, w2 = { onWillAddFirstListener() {
        g2 = y2(E2.fire, E2);
      }, onDidRemoveLastListener() {
        g2?.dispose();
      } };
      T2 || t2(w2);
      let E2 = new v2(w2);
      return T2?.add(E2), E2.event;
    }
    function c(y2, T2) {
      return T2 instanceof Array ? T2.push(y2) : T2 && T2.add(y2), y2;
    }
    function d(y2, T2, g2 = 100, w2 = false, E2 = false, x, N) {
      let Z, te, Oe, ze = 0, le, et = { leakWarningThreshold: x, onWillAddFirstListener() {
        Z = y2((ht) => {
          ze++, te = T2(te, ht), w2 && !Oe && (me.fire(te), te = void 0), le = () => {
            let fi = te;
            te = void 0, Oe = void 0, (!w2 || ze > 1) && me.fire(fi), ze = 0;
          }, typeof g2 == "number" ? (clearTimeout(Oe), Oe = setTimeout(le, g2)) : Oe === void 0 && (Oe = 0, queueMicrotask(le));
        });
      }, onWillRemoveListener() {
        E2 && ze > 0 && le?.();
      }, onDidRemoveLastListener() {
        le = void 0, Z.dispose();
      } };
      N || t2(et);
      let me = new v2(et);
      return N?.add(me), me.event;
    }
    Qe.debounce = d;
    function _2(y2, T2 = 0, g2) {
      return Qe.debounce(y2, (w2, E2) => w2 ? (w2.push(E2), w2) : [E2], T2, void 0, true, void 0, g2);
    }
    Qe.accumulate = _2;
    function p2(y2, T2 = (w2, E2) => w2 === E2, g2) {
      let w2 = true, E2;
      return o(y2, (x) => {
        let N = w2 || !T2(x, E2);
        return w2 = false, E2 = x, N;
      }, g2);
    }
    Qe.latch = p2;
    function m2(y2, T2, g2) {
      return [Qe.filter(y2, T2, g2), Qe.filter(y2, (w2) => !T2(w2), g2)];
    }
    Qe.split = m2;
    function f(y2, T2 = false, g2 = [], w2) {
      let E2 = g2.slice(), x = y2((te) => {
        E2 ? E2.push(te) : Z.fire(te);
      });
      w2 && w2.add(x);
      let N = () => {
        E2?.forEach((te) => Z.fire(te)), E2 = null;
      }, Z = new v2({ onWillAddFirstListener() {
        x || (x = y2((te) => Z.fire(te)), w2 && w2.add(x));
      }, onDidAddFirstListener() {
        E2 && (T2 ? setTimeout(N) : N());
      }, onDidRemoveLastListener() {
        x && x.dispose(), x = null;
      } });
      return w2 && w2.add(Z), Z.event;
    }
    Qe.buffer = f;
    function A2(y2, T2) {
      return (w2, E2, x) => {
        let N = T2(new O2());
        return y2(function(Z) {
          let te = N.evaluate(Z);
          te !== R && w2.call(E2, te);
        }, void 0, x);
      };
    }
    Qe.chain = A2;
    let R = Symbol("HaltChainable");
    class O2 {
      constructor() {
        this.steps = [];
      }
      map(T2) {
        return this.steps.push(T2), this;
      }
      forEach(T2) {
        return this.steps.push((g2) => (T2(g2), g2)), this;
      }
      filter(T2) {
        return this.steps.push((g2) => T2(g2) ? g2 : R), this;
      }
      reduce(T2, g2) {
        let w2 = g2;
        return this.steps.push((E2) => (w2 = T2(w2, E2), w2)), this;
      }
      latch(T2 = (g2, w2) => g2 === w2) {
        let g2 = true, w2;
        return this.steps.push((E2) => {
          let x = g2 || !T2(E2, w2);
          return g2 = false, w2 = E2, x ? E2 : R;
        }), this;
      }
      evaluate(T2) {
        for (let g2 of this.steps) if (T2 = g2(T2), T2 === R) break;
        return T2;
      }
    }
    function I2(y2, T2, g2 = (w2) => w2) {
      let w2 = (...Z) => N.fire(g2(...Z)), E2 = () => y2.on(T2, w2), x = () => y2.removeListener(T2, w2), N = new v2({ onWillAddFirstListener: E2, onDidRemoveLastListener: x });
      return N.event;
    }
    Qe.fromNodeEventEmitter = I2;
    function k2(y2, T2, g2 = (w2) => w2) {
      let w2 = (...Z) => N.fire(g2(...Z)), E2 = () => y2.addEventListener(T2, w2), x = () => y2.removeEventListener(T2, w2), N = new v2({ onWillAddFirstListener: E2, onDidRemoveLastListener: x });
      return N.event;
    }
    Qe.fromDOMEventEmitter = k2;
    function P(y2) {
      return new Promise((T2) => i(y2)(T2));
    }
    Qe.toPromise = P;
    function oe(y2) {
      let T2 = new v2();
      return y2.then((g2) => {
        T2.fire(g2);
      }, () => {
        T2.fire(void 0);
      }).finally(() => {
        T2.dispose();
      }), T2.event;
    }
    Qe.fromPromise = oe;
    function Me(y2, T2) {
      return y2((g2) => T2.fire(g2));
    }
    Qe.forward = Me;
    function Pe(y2, T2, g2) {
      return T2(g2), y2((w2) => T2(w2));
    }
    Qe.runAndSubscribe = Pe;
    class Ke {
      constructor(T2, g2) {
        this._observable = T2;
        this._counter = 0;
        this._hasChanged = false;
        let w2 = { onWillAddFirstListener: () => {
          T2.addObserver(this);
        }, onDidRemoveLastListener: () => {
          T2.removeObserver(this);
        } };
        g2 || t2(w2), this.emitter = new v2(w2), g2 && g2.add(this.emitter);
      }
      beginUpdate(T2) {
        this._counter++;
      }
      handlePossibleChange(T2) {
      }
      handleChange(T2, g2) {
        this._hasChanged = true;
      }
      endUpdate(T2) {
        this._counter--, this._counter === 0 && (this._observable.reportChanges(), this._hasChanged && (this._hasChanged = false, this.emitter.fire(this._observable.get())));
      }
    }
    function di(y2, T2) {
      return new Ke(y2, T2).emitter.event;
    }
    Qe.fromObservable = di;
    function V(y2) {
      return (T2, g2, w2) => {
        let E2 = 0, x = false, N = { beginUpdate() {
          E2++;
        }, endUpdate() {
          E2--, E2 === 0 && (y2.reportChanges(), x && (x = false, T2.call(g2)));
        }, handlePossibleChange() {
        }, handleChange() {
          x = true;
        } };
        y2.addObserver(N), y2.reportChanges();
        let Z = { dispose() {
          y2.removeObserver(N);
        } };
        return w2 instanceof Ee ? w2.add(Z) : Array.isArray(w2) && w2.push(Z), Z;
      };
    }
    Qe.fromObservableLight = V;
  })($2 ||= {});
  var Mt = class Mt2 {
    constructor(t2) {
      this.listenerCount = 0;
      this.invocationCount = 0;
      this.elapsedOverall = 0;
      this.durations = [];
      this.name = `${t2}_${Mt2._idPool++}`, Mt2.all.add(this);
    }
    start(t2) {
      this._stopWatch = new mr(), this.listenerCount = t2;
    }
    stop() {
      if (this._stopWatch) {
        let t2 = this._stopWatch.elapsed();
        this.durations.push(t2), this.elapsedOverall += t2, this.invocationCount += 1, this._stopWatch = void 0;
      }
    }
  };
  Mt.all = /* @__PURE__ */ new Set(), Mt._idPool = 0;
  var $n = Mt;
  var po = -1;
  var br = class br2 {
    constructor(t2, e, i = (br2._idPool++).toString(16).padStart(3, "0")) {
      this._errorHandler = t2;
      this.threshold = e;
      this.name = i;
      this._warnCountdown = 0;
    }
    dispose() {
      this._stacks?.clear();
    }
    check(t2, e) {
      let i = this.threshold;
      if (i <= 0 || e < i) return;
      this._stacks || (this._stacks = /* @__PURE__ */ new Map());
      let r = this._stacks.get(t2.value) || 0;
      if (this._stacks.set(t2.value, r + 1), this._warnCountdown -= 1, this._warnCountdown <= 0) {
        this._warnCountdown = i * 0.5;
        let [n, o] = this.getMostFrequentStack(), l = `[${this.name}] potential listener LEAK detected, having ${e} listeners already. MOST frequent listener (${o}):`;
        console.warn(l), console.warn(n);
        let a = new qn(l, n);
        this._errorHandler(a);
      }
      return () => {
        let n = this._stacks.get(t2.value) || 0;
        this._stacks.set(t2.value, n - 1);
      };
    }
    getMostFrequentStack() {
      if (!this._stacks) return;
      let t2, e = 0;
      for (let [i, r] of this._stacks) (!t2 || e < r) && (t2 = [i, r], e = r);
      return t2;
    }
  };
  br._idPool = 1;
  var Vn = br;
  var gi = class s7 {
    constructor(t2) {
      this.value = t2;
    }
    static create() {
      let t2 = new Error();
      return new s7(t2.stack ?? "");
    }
    print() {
      console.warn(this.value.split(`
`).slice(2).join(`
`));
    }
  };
  var qn = class extends Error {
    constructor(t2, e) {
      super(t2), this.name = "ListenerLeakError", this.stack = e;
    }
  };
  var Yn = class extends Error {
    constructor(t2, e) {
      super(t2), this.name = "ListenerRefusalError", this.stack = e;
    }
  };
  var Vl = 0;
  var Pt = class {
    constructor(t2) {
      this.value = t2;
      this.id = Vl++;
    }
  };
  var ql = 2;
  var Yl = (s15, t2) => {
    if (s15 instanceof Pt) t2(s15);
    else for (let e = 0; e < s15.length; e++) {
      let i = s15[e];
      i && t2(i);
    }
  };
  var _r;
  if (Gl) {
    let s15 = [];
    setInterval(() => {
      s15.length !== 0 && (console.warn("[LEAKING LISTENERS] GC'ed these listeners that were NOT yet disposed:"), console.warn(s15.join(`
`)), s15.length = 0);
    }, 3e3), _r = new FinalizationRegistry((t2) => {
      typeof t2 == "string" && s15.push(t2);
    });
  }
  var v2 = class {
    constructor(t2) {
      this._size = 0;
      this._options = t2, this._leakageMon = po > 0 || this._options?.leakWarningThreshold ? new Vn(t2?.onListenerError ?? Lt, this._options?.leakWarningThreshold ?? po) : void 0, this._perfMon = this._options?._profName ? new $n(this._options._profName) : void 0, this._deliveryQueue = this._options?.deliveryQueue;
    }
    dispose() {
      if (!this._disposed) {
        if (this._disposed = true, this._deliveryQueue?.current === this && this._deliveryQueue.reset(), this._listeners) {
          if (fo) {
            let t2 = this._listeners;
            queueMicrotask(() => {
              Yl(t2, (e) => e.stack?.print());
            });
          }
          this._listeners = void 0, this._size = 0;
        }
        this._options?.onDidRemoveLastListener?.(), this._leakageMon?.dispose();
      }
    }
    get event() {
      return this._event ??= (t2, e, i) => {
        if (this._leakageMon && this._size > this._leakageMon.threshold ** 2) {
          let a = `[${this._leakageMon.name}] REFUSES to accept new listeners because it exceeded its threshold by far (${this._size} vs ${this._leakageMon.threshold})`;
          console.warn(a);
          let u = this._leakageMon.getMostFrequentStack() ?? ["UNKNOWN stack", -1], h2 = new Yn(`${a}. HINT: Stack shows most frequent listener (${u[1]}-times)`, u[0]);
          return (this._options?.onListenerError || Lt)(h2), D2.None;
        }
        if (this._disposed) return D2.None;
        e && (t2 = t2.bind(e));
        let r = new Pt(t2), n, o;
        this._leakageMon && this._size >= Math.ceil(this._leakageMon.threshold * 0.2) && (r.stack = gi.create(), n = this._leakageMon.check(r.stack, this._size + 1)), fo && (r.stack = o ?? gi.create()), this._listeners ? this._listeners instanceof Pt ? (this._deliveryQueue ??= new jn(), this._listeners = [this._listeners, r]) : this._listeners.push(r) : (this._options?.onWillAddFirstListener?.(this), this._listeners = r, this._options?.onDidAddFirstListener?.(this)), this._size++;
        let l = C(() => {
          _r?.unregister(l), n?.(), this._removeListener(r);
        });
        if (i instanceof Ee ? i.add(l) : Array.isArray(i) && i.push(l), _r) {
          let a = new Error().stack.split(`
`).slice(2, 3).join(`
`).trim(), u = /(file:|vscode-file:\/\/vscode-app)?(\/[^:]*:\d+:\d+)/.exec(a);
          _r.register(l, u?.[2] ?? a, l);
        }
        return l;
      }, this._event;
    }
    _removeListener(t2) {
      if (this._options?.onWillRemoveListener?.(this), !this._listeners) return;
      if (this._size === 1) {
        this._listeners = void 0, this._options?.onDidRemoveLastListener?.(this), this._size = 0;
        return;
      }
      let e = this._listeners, i = e.indexOf(t2);
      if (i === -1) throw console.log("disposed?", this._disposed), console.log("size?", this._size), console.log("arr?", JSON.stringify(this._listeners)), new Error("Attempted to dispose unknown listener");
      this._size--, e[i] = void 0;
      let r = this._deliveryQueue.current === this;
      if (this._size * ql <= e.length) {
        let n = 0;
        for (let o = 0; o < e.length; o++) e[o] ? e[n++] = e[o] : r && (this._deliveryQueue.end--, n < this._deliveryQueue.i && this._deliveryQueue.i--);
        e.length = n;
      }
    }
    _deliver(t2, e) {
      if (!t2) return;
      let i = this._options?.onListenerError || Lt;
      if (!i) {
        t2.value(e);
        return;
      }
      try {
        t2.value(e);
      } catch (r) {
        i(r);
      }
    }
    _deliverQueue(t2) {
      let e = t2.current._listeners;
      for (; t2.i < t2.end; ) this._deliver(e[t2.i++], t2.value);
      t2.reset();
    }
    fire(t2) {
      if (this._deliveryQueue?.current && (this._deliverQueue(this._deliveryQueue), this._perfMon?.stop()), this._perfMon?.start(this._size), this._listeners) if (this._listeners instanceof Pt) this._deliver(this._listeners, t2);
      else {
        let e = this._deliveryQueue;
        e.enqueue(this, t2, this._listeners.length), this._deliverQueue(e);
      }
      this._perfMon?.stop();
    }
    hasListeners() {
      return this._size > 0;
    }
  };
  var jn = class {
    constructor() {
      this.i = -1;
      this.end = 0;
    }
    enqueue(t2, e, i) {
      this.i = 0, this.end = i, this.current = t2, this.value = e;
    }
    reset() {
      this.i = this.end, this.current = void 0, this.value = void 0;
    }
  };
  var gr = class gr2 {
    constructor() {
      this.mapWindowIdToZoomLevel = /* @__PURE__ */ new Map();
      this._onDidChangeZoomLevel = new v2();
      this.onDidChangeZoomLevel = this._onDidChangeZoomLevel.event;
      this.mapWindowIdToZoomFactor = /* @__PURE__ */ new Map();
      this._onDidChangeFullscreen = new v2();
      this.onDidChangeFullscreen = this._onDidChangeFullscreen.event;
      this.mapWindowIdToFullScreen = /* @__PURE__ */ new Map();
    }
    getZoomLevel(t2) {
      return this.mapWindowIdToZoomLevel.get(this.getWindowId(t2)) ?? 0;
    }
    setZoomLevel(t2, e) {
      if (this.getZoomLevel(e) === t2) return;
      let i = this.getWindowId(e);
      this.mapWindowIdToZoomLevel.set(i, t2), this._onDidChangeZoomLevel.fire(i);
    }
    getZoomFactor(t2) {
      return this.mapWindowIdToZoomFactor.get(this.getWindowId(t2)) ?? 1;
    }
    setZoomFactor(t2, e) {
      this.mapWindowIdToZoomFactor.set(this.getWindowId(e), t2);
    }
    setFullscreen(t2, e) {
      if (this.isFullscreen(e) === t2) return;
      let i = this.getWindowId(e);
      this.mapWindowIdToFullScreen.set(i, t2), this._onDidChangeFullscreen.fire(i);
    }
    isFullscreen(t2) {
      return !!this.mapWindowIdToFullScreen.get(this.getWindowId(t2));
    }
    getWindowId(t2) {
      return t2.vscodeWindowId;
    }
  };
  gr.INSTANCE = new gr();
  var Si = gr;
  function Xl(s15, t2, e) {
    typeof t2 == "string" && (t2 = s15.matchMedia(t2)), t2.addEventListener("change", e);
  }
  var Eu = Si.INSTANCE.onDidChangeZoomLevel;
  function mo(s15) {
    return Si.INSTANCE.getZoomFactor(s15);
  }
  var Tu = Si.INSTANCE.onDidChangeFullscreen;
  var Ot = typeof navigator == "object" ? navigator.userAgent : "";
  var Ei = Ot.indexOf("Firefox") >= 0;
  var Bt = Ot.indexOf("AppleWebKit") >= 0;
  var Ti = Ot.indexOf("Chrome") >= 0;
  var Sr = !Ti && Ot.indexOf("Safari") >= 0;
  var Iu = Ot.indexOf("Electron/") >= 0;
  var yu = Ot.indexOf("Android") >= 0;
  var vr = false;
  if (typeof fe.matchMedia == "function") {
    let s15 = fe.matchMedia("(display-mode: standalone) or (display-mode: window-controls-overlay)"), t2 = fe.matchMedia("(display-mode: fullscreen)");
    vr = s15.matches, Xl(fe, s15, ({ matches: e }) => {
      vr && t2.matches || (vr = e);
    });
  }
  function _o() {
    return vr;
  }
  var Nt = "en";
  var yr = false;
  var xr = false;
  var Ii = false;
  var Zl = false;
  var vo = false;
  var go = false;
  var Jl = false;
  var Ql = false;
  var ea = false;
  var ta = false;
  var Tr;
  var Ir = Nt;
  var bo = Nt;
  var ia;
  var $e;
  var Ve = globalThis;
  var xe;
  typeof Ve.vscode < "u" && typeof Ve.vscode.process < "u" ? xe = Ve.vscode.process : typeof process < "u" && typeof process?.versions?.node == "string" && (xe = process);
  var So = typeof xe?.versions?.electron == "string";
  var ra = So && xe?.type === "renderer";
  if (typeof xe == "object") {
    yr = xe.platform === "win32", xr = xe.platform === "darwin", Ii = xe.platform === "linux", Zl = Ii && !!xe.env.SNAP && !!xe.env.SNAP_REVISION, Jl = So, ea = !!xe.env.CI || !!xe.env.BUILD_ARTIFACTSTAGINGDIRECTORY, Tr = Nt, Ir = Nt;
    let s15 = xe.env.VSCODE_NLS_CONFIG;
    if (s15) try {
      let t2 = JSON.parse(s15);
      Tr = t2.userLocale, bo = t2.osLocale, Ir = t2.resolvedLanguage || Nt, ia = t2.languagePack?.translationsConfigFile;
    } catch {
    }
    vo = true;
  } else typeof navigator == "object" && !ra ? ($e = navigator.userAgent, yr = $e.indexOf("Windows") >= 0, xr = $e.indexOf("Macintosh") >= 0, Ql = ($e.indexOf("Macintosh") >= 0 || $e.indexOf("iPad") >= 0 || $e.indexOf("iPhone") >= 0) && !!navigator.maxTouchPoints && navigator.maxTouchPoints > 0, Ii = $e.indexOf("Linux") >= 0, ta = $e?.indexOf("Mobi") >= 0, go = true, Ir = globalThis._VSCODE_NLS_LANGUAGE || Nt, Tr = navigator.language.toLowerCase(), bo = Tr) : console.error("Unable to resolve platform.");
  var Xn = 0;
  xr ? Xn = 1 : yr ? Xn = 3 : Ii && (Xn = 2);
  var wr = yr;
  var Te = xr;
  var Zn = Ii;
  var Dr = vo;
  var na = go && typeof Ve.importScripts == "function";
  var xu = na ? Ve.origin : void 0;
  var Fe = $e;
  var st = Ir;
  var sa;
  ((i) => {
    function s15() {
      return st;
    }
    i.value = s15;
    function t2() {
      return st.length === 2 ? st === "en" : st.length >= 3 ? st[0] === "e" && st[1] === "n" && st[2] === "-" : false;
    }
    i.isDefaultVariant = t2;
    function e() {
      return st === "en";
    }
    i.isDefault = e;
  })(sa ||= {});
  var oa = typeof Ve.postMessage == "function" && !Ve.importScripts;
  var Eo = (() => {
    if (oa) {
      let s15 = [];
      Ve.addEventListener("message", (e) => {
        if (e.data && e.data.vscodeScheduleAsyncWork) for (let i = 0, r = s15.length; i < r; i++) {
          let n = s15[i];
          if (n.id === e.data.vscodeScheduleAsyncWork) {
            s15.splice(i, 1), n.callback();
            return;
          }
        }
      });
      let t2 = 0;
      return (e) => {
        let i = ++t2;
        s15.push({ id: i, callback: e }), Ve.postMessage({ vscodeScheduleAsyncWork: i }, "*");
      };
    }
    return (s15) => setTimeout(s15);
  })();
  var la = !!(Fe && Fe.indexOf("Chrome") >= 0);
  var wu = !!(Fe && Fe.indexOf("Firefox") >= 0);
  var Du = !!(!la && Fe && Fe.indexOf("Safari") >= 0);
  var Ru = !!(Fe && Fe.indexOf("Edg/") >= 0);
  var Lu = !!(Fe && Fe.indexOf("Android") >= 0);
  var ot = typeof navigator == "object" ? navigator : {};
  var aa = { clipboard: { writeText: Dr || document.queryCommandSupported && document.queryCommandSupported("copy") || !!(ot && ot.clipboard && ot.clipboard.writeText), readText: Dr || !!(ot && ot.clipboard && ot.clipboard.readText) }, keyboard: Dr || _o() ? 0 : ot.keyboard || Sr ? 1 : 2, touch: "ontouchstart" in fe || ot.maxTouchPoints > 0, pointerEvents: fe.PointerEvent && ("ontouchstart" in fe || navigator.maxTouchPoints > 0) };
  var yi = class {
    constructor() {
      this._keyCodeToStr = [], this._strToKeyCode = /* @__PURE__ */ Object.create(null);
    }
    define(t2, e) {
      this._keyCodeToStr[t2] = e, this._strToKeyCode[e.toLowerCase()] = t2;
    }
    keyCodeToStr(t2) {
      return this._keyCodeToStr[t2];
    }
    strToKeyCode(t2) {
      return this._strToKeyCode[t2.toLowerCase()] || 0;
    }
  };
  var Jn = new yi();
  var To = new yi();
  var Io = new yi();
  var yo = new Array(230);
  var Qn;
  ((o) => {
    function s15(l) {
      return Jn.keyCodeToStr(l);
    }
    o.toString = s15;
    function t2(l) {
      return Jn.strToKeyCode(l);
    }
    o.fromString = t2;
    function e(l) {
      return To.keyCodeToStr(l);
    }
    o.toUserSettingsUS = e;
    function i(l) {
      return Io.keyCodeToStr(l);
    }
    o.toUserSettingsGeneral = i;
    function r(l) {
      return To.strToKeyCode(l) || Io.strToKeyCode(l);
    }
    o.fromUserSettings = r;
    function n(l) {
      if (l >= 98 && l <= 113) return null;
      switch (l) {
        case 16:
          return "Up";
        case 18:
          return "Down";
        case 15:
          return "Left";
        case 17:
          return "Right";
      }
      return Jn.keyCodeToStr(l);
    }
    o.toElectronAccelerator = n;
  })(Qn ||= {});
  var Rr = class s8 {
    constructor(t2, e, i, r, n) {
      this.ctrlKey = t2;
      this.shiftKey = e;
      this.altKey = i;
      this.metaKey = r;
      this.keyCode = n;
    }
    equals(t2) {
      return t2 instanceof s8 && this.ctrlKey === t2.ctrlKey && this.shiftKey === t2.shiftKey && this.altKey === t2.altKey && this.metaKey === t2.metaKey && this.keyCode === t2.keyCode;
    }
    getHashCode() {
      let t2 = this.ctrlKey ? "1" : "0", e = this.shiftKey ? "1" : "0", i = this.altKey ? "1" : "0", r = this.metaKey ? "1" : "0";
      return `K${t2}${e}${i}${r}${this.keyCode}`;
    }
    isModifierKey() {
      return this.keyCode === 0 || this.keyCode === 5 || this.keyCode === 57 || this.keyCode === 6 || this.keyCode === 4;
    }
    toKeybinding() {
      return new es([this]);
    }
    isDuplicateModifierCase() {
      return this.ctrlKey && this.keyCode === 5 || this.shiftKey && this.keyCode === 4 || this.altKey && this.keyCode === 6 || this.metaKey && this.keyCode === 57;
    }
  };
  var es = class {
    constructor(t2) {
      if (t2.length === 0) throw eo("chords");
      this.chords = t2;
    }
    getHashCode() {
      let t2 = "";
      for (let e = 0, i = this.chords.length; e < i; e++) e !== 0 && (t2 += ";"), t2 += this.chords[e].getHashCode();
      return t2;
    }
    equals(t2) {
      if (t2 === null || this.chords.length !== t2.chords.length) return false;
      for (let e = 0; e < this.chords.length; e++) if (!this.chords[e].equals(t2.chords[e])) return false;
      return true;
    }
  };
  function ca(s15) {
    if (s15.charCode) {
      let e = String.fromCharCode(s15.charCode).toUpperCase();
      return Qn.fromString(e);
    }
    let t2 = s15.keyCode;
    if (t2 === 3) return 7;
    if (Ei) switch (t2) {
      case 59:
        return 85;
      case 60:
        if (Zn) return 97;
        break;
      case 61:
        return 86;
      case 107:
        return 109;
      case 109:
        return 111;
      case 173:
        return 88;
      case 224:
        if (Te) return 57;
        break;
    }
    else if (Bt) {
      if (Te && t2 === 93) return 57;
      if (!Te && t2 === 92) return 57;
    }
    return yo[t2] || 0;
  }
  var ua = Te ? 256 : 2048;
  var ha = 512;
  var da = 1024;
  var fa = Te ? 2048 : 256;
  var ft = class {
    constructor(t2) {
      this._standardKeyboardEventBrand = true;
      let e = t2;
      this.browserEvent = e, this.target = e.target, this.ctrlKey = e.ctrlKey, this.shiftKey = e.shiftKey, this.altKey = e.altKey, this.metaKey = e.metaKey, this.altGraphKey = e.getModifierState?.("AltGraph"), this.keyCode = ca(e), this.code = e.code, this.ctrlKey = this.ctrlKey || this.keyCode === 5, this.altKey = this.altKey || this.keyCode === 6, this.shiftKey = this.shiftKey || this.keyCode === 4, this.metaKey = this.metaKey || this.keyCode === 57, this._asKeybinding = this._computeKeybinding(), this._asKeyCodeChord = this._computeKeyCodeChord();
    }
    preventDefault() {
      this.browserEvent && this.browserEvent.preventDefault && this.browserEvent.preventDefault();
    }
    stopPropagation() {
      this.browserEvent && this.browserEvent.stopPropagation && this.browserEvent.stopPropagation();
    }
    toKeyCodeChord() {
      return this._asKeyCodeChord;
    }
    equals(t2) {
      return this._asKeybinding === t2;
    }
    _computeKeybinding() {
      let t2 = 0;
      this.keyCode !== 5 && this.keyCode !== 4 && this.keyCode !== 6 && this.keyCode !== 57 && (t2 = this.keyCode);
      let e = 0;
      return this.ctrlKey && (e |= ua), this.altKey && (e |= ha), this.shiftKey && (e |= da), this.metaKey && (e |= fa), e |= t2, e;
    }
    _computeKeyCodeChord() {
      let t2 = 0;
      return this.keyCode !== 5 && this.keyCode !== 4 && this.keyCode !== 6 && this.keyCode !== 57 && (t2 = this.keyCode), new Rr(this.ctrlKey, this.shiftKey, this.altKey, this.metaKey, t2);
    }
  };
  var wo = /* @__PURE__ */ new WeakMap();
  function pa(s15) {
    if (!s15.parent || s15.parent === s15) return null;
    try {
      let t2 = s15.location, e = s15.parent.location;
      if (t2.origin !== "null" && e.origin !== "null" && t2.origin !== e.origin) return null;
    } catch {
      return null;
    }
    return s15.parent;
  }
  var Lr = class {
    static getSameOriginWindowChain(t2) {
      let e = wo.get(t2);
      if (!e) {
        e = [], wo.set(t2, e);
        let i = t2, r;
        do
          r = pa(i), r ? e.push({ window: new WeakRef(i), iframeElement: i.frameElement || null }) : e.push({ window: new WeakRef(i), iframeElement: null }), i = r;
        while (i);
      }
      return e.slice(0);
    }
    static getPositionOfChildWindowRelativeToAncestorWindow(t2, e) {
      if (!e || t2 === e) return { top: 0, left: 0 };
      let i = 0, r = 0, n = this.getSameOriginWindowChain(t2);
      for (let o of n) {
        let l = o.window.deref();
        if (i += l?.scrollY ?? 0, r += l?.scrollX ?? 0, l === e || !o.iframeElement) break;
        let a = o.iframeElement.getBoundingClientRect();
        i += a.top, r += a.left;
      }
      return { top: i, left: r };
    }
  };
  var qe = class {
    constructor(t2, e) {
      this.timestamp = Date.now(), this.browserEvent = e, this.leftButton = e.button === 0, this.middleButton = e.button === 1, this.rightButton = e.button === 2, this.buttons = e.buttons, this.target = e.target, this.detail = e.detail || 1, e.type === "dblclick" && (this.detail = 2), this.ctrlKey = e.ctrlKey, this.shiftKey = e.shiftKey, this.altKey = e.altKey, this.metaKey = e.metaKey, typeof e.pageX == "number" ? (this.posx = e.pageX, this.posy = e.pageY) : (this.posx = e.clientX + this.target.ownerDocument.body.scrollLeft + this.target.ownerDocument.documentElement.scrollLeft, this.posy = e.clientY + this.target.ownerDocument.body.scrollTop + this.target.ownerDocument.documentElement.scrollTop);
      let i = Lr.getPositionOfChildWindowRelativeToAncestorWindow(t2, e.view);
      this.posx -= i.left, this.posy -= i.top;
    }
    preventDefault() {
      this.browserEvent.preventDefault();
    }
    stopPropagation() {
      this.browserEvent.stopPropagation();
    }
  };
  var xi = class {
    constructor(t2, e = 0, i = 0) {
      this.browserEvent = t2 || null, this.target = t2 ? t2.target || t2.targetNode || t2.srcElement : null, this.deltaY = i, this.deltaX = e;
      let r = false;
      if (Ti) {
        let n = navigator.userAgent.match(/Chrome\/(\d+)/);
        r = (n ? parseInt(n[1]) : 123) <= 122;
      }
      if (t2) {
        let n = t2, o = t2, l = t2.view?.devicePixelRatio || 1;
        if (typeof n.wheelDeltaY < "u") r ? this.deltaY = n.wheelDeltaY / (120 * l) : this.deltaY = n.wheelDeltaY / 120;
        else if (typeof o.VERTICAL_AXIS < "u" && o.axis === o.VERTICAL_AXIS) this.deltaY = -o.detail / 3;
        else if (t2.type === "wheel") {
          let a = t2;
          a.deltaMode === a.DOM_DELTA_LINE ? Ei && !Te ? this.deltaY = -t2.deltaY / 3 : this.deltaY = -t2.deltaY : this.deltaY = -t2.deltaY / 40;
        }
        if (typeof n.wheelDeltaX < "u") Sr && wr ? this.deltaX = -(n.wheelDeltaX / 120) : r ? this.deltaX = n.wheelDeltaX / (120 * l) : this.deltaX = n.wheelDeltaX / 120;
        else if (typeof o.HORIZONTAL_AXIS < "u" && o.axis === o.HORIZONTAL_AXIS) this.deltaX = -t2.detail / 3;
        else if (t2.type === "wheel") {
          let a = t2;
          a.deltaMode === a.DOM_DELTA_LINE ? Ei && !Te ? this.deltaX = -t2.deltaX / 3 : this.deltaX = -t2.deltaX : this.deltaX = -t2.deltaX / 40;
        }
        this.deltaY === 0 && this.deltaX === 0 && t2.wheelDelta && (r ? this.deltaY = t2.wheelDelta / (120 * l) : this.deltaY = t2.wheelDelta / 120);
      }
    }
    preventDefault() {
      this.browserEvent?.preventDefault();
    }
    stopPropagation() {
      this.browserEvent?.stopPropagation();
    }
  };
  var Do = Object.freeze(function(s15, t2) {
    let e = setTimeout(s15.bind(t2), 0);
    return { dispose() {
      clearTimeout(e);
    } };
  });
  var ma;
  ((i) => {
    function s15(r) {
      return r === i.None || r === i.Cancelled || r instanceof ts ? true : !r || typeof r != "object" ? false : typeof r.isCancellationRequested == "boolean" && typeof r.onCancellationRequested == "function";
    }
    i.isCancellationToken = s15, i.None = Object.freeze({ isCancellationRequested: false, onCancellationRequested: $2.None }), i.Cancelled = Object.freeze({ isCancellationRequested: true, onCancellationRequested: Do });
  })(ma ||= {});
  var ts = class {
    constructor() {
      this._isCancelled = false;
      this._emitter = null;
    }
    cancel() {
      this._isCancelled || (this._isCancelled = true, this._emitter && (this._emitter.fire(void 0), this.dispose()));
    }
    get isCancellationRequested() {
      return this._isCancelled;
    }
    get onCancellationRequested() {
      return this._isCancelled ? Do : (this._emitter || (this._emitter = new v2()), this._emitter.event);
    }
    dispose() {
      this._emitter && (this._emitter.dispose(), this._emitter = null);
    }
  };
  var _a = Symbol("MicrotaskDelay");
  var Ye = class {
    constructor(t2, e) {
      this._isDisposed = false;
      this._token = -1, typeof t2 == "function" && typeof e == "number" && this.setIfNotSet(t2, e);
    }
    dispose() {
      this.cancel(), this._isDisposed = true;
    }
    cancel() {
      this._token !== -1 && (clearTimeout(this._token), this._token = -1);
    }
    cancelAndSet(t2, e) {
      if (this._isDisposed) throw new Rt("Calling 'cancelAndSet' on a disposed TimeoutTimer");
      this.cancel(), this._token = setTimeout(() => {
        this._token = -1, t2();
      }, e);
    }
    setIfNotSet(t2, e) {
      if (this._isDisposed) throw new Rt("Calling 'setIfNotSet' on a disposed TimeoutTimer");
      this._token === -1 && (this._token = setTimeout(() => {
        this._token = -1, t2();
      }, e));
    }
  };
  var kr = class {
    constructor() {
      this.disposable = void 0;
      this.isDisposed = false;
    }
    cancel() {
      this.disposable?.dispose(), this.disposable = void 0;
    }
    cancelAndSet(t2, e, i = globalThis) {
      if (this.isDisposed) throw new Rt("Calling 'cancelAndSet' on a disposed IntervalTimer");
      this.cancel();
      let r = i.setInterval(() => {
        t2();
      }, e);
      this.disposable = C(() => {
        i.clearInterval(r), this.disposable = void 0;
      });
    }
    dispose() {
      this.cancel(), this.isDisposed = true;
    }
  };
  var ba;
  var Ar;
  (function() {
    typeof globalThis.requestIdleCallback != "function" || typeof globalThis.cancelIdleCallback != "function" ? Ar = (s15, t2) => {
      Eo(() => {
        if (e) return;
        let i = Date.now() + 15;
        t2(Object.freeze({ didTimeout: true, timeRemaining() {
          return Math.max(0, i - Date.now());
        } }));
      });
      let e = false;
      return { dispose() {
        e || (e = true);
      } };
    } : Ar = (s15, t2, e) => {
      let i = s15.requestIdleCallback(t2, typeof e == "number" ? { timeout: e } : void 0), r = false;
      return { dispose() {
        r || (r = true, s15.cancelIdleCallback(i));
      } };
    }, ba = (s15) => Ar(globalThis, s15);
  })();
  var va;
  ((e) => {
    async function s15(i) {
      let r, n = await Promise.all(i.map((o) => o.then((l) => l, (l) => {
        r || (r = l);
      })));
      if (typeof r < "u") throw r;
      return n;
    }
    e.settled = s15;
    function t2(i) {
      return new Promise(async (r, n) => {
        try {
          await i(r, n);
        } catch (o) {
          n(o);
        }
      });
    }
    e.withAsyncBody = t2;
  })(va ||= {});
  var _e = class _e2 {
    static fromArray(t2) {
      return new _e2((e) => {
        e.emitMany(t2);
      });
    }
    static fromPromise(t2) {
      return new _e2(async (e) => {
        e.emitMany(await t2);
      });
    }
    static fromPromises(t2) {
      return new _e2(async (e) => {
        await Promise.all(t2.map(async (i) => e.emitOne(await i)));
      });
    }
    static merge(t2) {
      return new _e2(async (e) => {
        await Promise.all(t2.map(async (i) => {
          for await (let r of i) e.emitOne(r);
        }));
      });
    }
    constructor(t2, e) {
      this._state = 0, this._results = [], this._error = null, this._onReturn = e, this._onStateChanged = new v2(), queueMicrotask(async () => {
        let i = { emitOne: (r) => this.emitOne(r), emitMany: (r) => this.emitMany(r), reject: (r) => this.reject(r) };
        try {
          await Promise.resolve(t2(i)), this.resolve();
        } catch (r) {
          this.reject(r);
        } finally {
          i.emitOne = void 0, i.emitMany = void 0, i.reject = void 0;
        }
      });
    }
    [Symbol.asyncIterator]() {
      let t2 = 0;
      return { next: async () => {
        do {
          if (this._state === 2) throw this._error;
          if (t2 < this._results.length) return { done: false, value: this._results[t2++] };
          if (this._state === 1) return { done: true, value: void 0 };
          await $2.toPromise(this._onStateChanged.event);
        } while (true);
      }, return: async () => (this._onReturn?.(), { done: true, value: void 0 }) };
    }
    static map(t2, e) {
      return new _e2(async (i) => {
        for await (let r of t2) i.emitOne(e(r));
      });
    }
    map(t2) {
      return _e2.map(this, t2);
    }
    static filter(t2, e) {
      return new _e2(async (i) => {
        for await (let r of t2) e(r) && i.emitOne(r);
      });
    }
    filter(t2) {
      return _e2.filter(this, t2);
    }
    static coalesce(t2) {
      return _e2.filter(t2, (e) => !!e);
    }
    coalesce() {
      return _e2.coalesce(this);
    }
    static async toPromise(t2) {
      let e = [];
      for await (let i of t2) e.push(i);
      return e;
    }
    toPromise() {
      return _e2.toPromise(this);
    }
    emitOne(t2) {
      this._state === 0 && (this._results.push(t2), this._onStateChanged.fire());
    }
    emitMany(t2) {
      this._state === 0 && (this._results = this._results.concat(t2), this._onStateChanged.fire());
    }
    resolve() {
      this._state === 0 && (this._state = 1, this._onStateChanged.fire());
    }
    reject(t2) {
      this._state === 0 && (this._state = 2, this._error = t2, this._onStateChanged.fire());
    }
  };
  _e.EMPTY = _e.fromArray([]);
  function Lo(s15) {
    return 55296 <= s15 && s15 <= 56319;
  }
  function is(s15) {
    return 56320 <= s15 && s15 <= 57343;
  }
  function Ao(s15, t2) {
    return (s15 - 55296 << 10) + (t2 - 56320) + 65536;
  }
  function Mo(s15) {
    return ns(s15, 0);
  }
  function ns(s15, t2) {
    switch (typeof s15) {
      case "object":
        return s15 === null ? je(349, t2) : Array.isArray(s15) ? Ea(s15, t2) : Ta(s15, t2);
      case "string":
        return Po(s15, t2);
      case "boolean":
        return Sa(s15, t2);
      case "number":
        return je(s15, t2);
      case "undefined":
        return je(937, t2);
      default:
        return je(617, t2);
    }
  }
  function je(s15, t2) {
    return (t2 << 5) - t2 + s15 | 0;
  }
  function Sa(s15, t2) {
    return je(s15 ? 433 : 863, t2);
  }
  function Po(s15, t2) {
    t2 = je(149417, t2);
    for (let e = 0, i = s15.length; e < i; e++) t2 = je(s15.charCodeAt(e), t2);
    return t2;
  }
  function Ea(s15, t2) {
    return t2 = je(104579, t2), s15.reduce((e, i) => ns(i, e), t2);
  }
  function Ta(s15, t2) {
    return t2 = je(181387, t2), Object.keys(s15).sort().reduce((e, i) => (e = Po(i, e), ns(s15[i], e)), t2);
  }
  function rs(s15, t2, e = 32) {
    let i = e - t2, r = ~((1 << i) - 1);
    return (s15 << t2 | (r & s15) >>> i) >>> 0;
  }
  function ko(s15, t2 = 0, e = s15.byteLength, i = 0) {
    for (let r = 0; r < e; r++) s15[t2 + r] = i;
  }
  function Ia(s15, t2, e = "0") {
    for (; s15.length < t2; ) s15 = e + s15;
    return s15;
  }
  function wi(s15, t2 = 32) {
    return s15 instanceof ArrayBuffer ? Array.from(new Uint8Array(s15)).map((e) => e.toString(16).padStart(2, "0")).join("") : Ia((s15 >>> 0).toString(16), t2 / 4);
  }
  var Cr = class Cr2 {
    constructor() {
      this._h0 = 1732584193;
      this._h1 = 4023233417;
      this._h2 = 2562383102;
      this._h3 = 271733878;
      this._h4 = 3285377520;
      this._buff = new Uint8Array(67), this._buffDV = new DataView(this._buff.buffer), this._buffLen = 0, this._totalLen = 0, this._leftoverHighSurrogate = 0, this._finished = false;
    }
    update(t2) {
      let e = t2.length;
      if (e === 0) return;
      let i = this._buff, r = this._buffLen, n = this._leftoverHighSurrogate, o, l;
      for (n !== 0 ? (o = n, l = -1, n = 0) : (o = t2.charCodeAt(0), l = 0); ; ) {
        let a = o;
        if (Lo(o)) if (l + 1 < e) {
          let u = t2.charCodeAt(l + 1);
          is(u) ? (l++, a = Ao(o, u)) : a = 65533;
        } else {
          n = o;
          break;
        }
        else is(o) && (a = 65533);
        if (r = this._push(i, r, a), l++, l < e) o = t2.charCodeAt(l);
        else break;
      }
      this._buffLen = r, this._leftoverHighSurrogate = n;
    }
    _push(t2, e, i) {
      return i < 128 ? t2[e++] = i : i < 2048 ? (t2[e++] = 192 | (i & 1984) >>> 6, t2[e++] = 128 | (i & 63) >>> 0) : i < 65536 ? (t2[e++] = 224 | (i & 61440) >>> 12, t2[e++] = 128 | (i & 4032) >>> 6, t2[e++] = 128 | (i & 63) >>> 0) : (t2[e++] = 240 | (i & 1835008) >>> 18, t2[e++] = 128 | (i & 258048) >>> 12, t2[e++] = 128 | (i & 4032) >>> 6, t2[e++] = 128 | (i & 63) >>> 0), e >= 64 && (this._step(), e -= 64, this._totalLen += 64, t2[0] = t2[64], t2[1] = t2[65], t2[2] = t2[66]), e;
    }
    digest() {
      return this._finished || (this._finished = true, this._leftoverHighSurrogate && (this._leftoverHighSurrogate = 0, this._buffLen = this._push(this._buff, this._buffLen, 65533)), this._totalLen += this._buffLen, this._wrapUp()), wi(this._h0) + wi(this._h1) + wi(this._h2) + wi(this._h3) + wi(this._h4);
    }
    _wrapUp() {
      this._buff[this._buffLen++] = 128, ko(this._buff, this._buffLen), this._buffLen > 56 && (this._step(), ko(this._buff));
      let t2 = 8 * this._totalLen;
      this._buffDV.setUint32(56, Math.floor(t2 / 4294967296), false), this._buffDV.setUint32(60, t2 % 4294967296, false), this._step();
    }
    _step() {
      let t2 = Cr2._bigBlock32, e = this._buffDV;
      for (let c = 0; c < 64; c += 4) t2.setUint32(c, e.getUint32(c, false), false);
      for (let c = 64; c < 320; c += 4) t2.setUint32(c, rs(t2.getUint32(c - 12, false) ^ t2.getUint32(c - 32, false) ^ t2.getUint32(c - 56, false) ^ t2.getUint32(c - 64, false), 1), false);
      let i = this._h0, r = this._h1, n = this._h2, o = this._h3, l = this._h4, a, u, h2;
      for (let c = 0; c < 80; c++) c < 20 ? (a = r & n | ~r & o, u = 1518500249) : c < 40 ? (a = r ^ n ^ o, u = 1859775393) : c < 60 ? (a = r & n | r & o | n & o, u = 2400959708) : (a = r ^ n ^ o, u = 3395469782), h2 = rs(i, 5) + a + l + u + t2.getUint32(c * 4, false) & 4294967295, l = o, o = n, n = rs(r, 30), r = i, i = h2;
      this._h0 = this._h0 + i & 4294967295, this._h1 = this._h1 + r & 4294967295, this._h2 = this._h2 + n & 4294967295, this._h3 = this._h3 + o & 4294967295, this._h4 = this._h4 + l & 4294967295;
    }
  };
  Cr._bigBlock32 = new DataView(new ArrayBuffer(320));
  var { registerWindow: Bh, getWindow: be, getDocument: Nh, getWindows: Fh, getWindowsCount: Hh, getWindowId: Oo, getWindowById: Wh, hasWindow: Uh, onDidRegisterWindow: No, onWillUnregisterWindow: Kh, onDidUnregisterWindow: zh } = (function() {
    let s15 = /* @__PURE__ */ new Map();
    fe;
    let t2 = { window: fe, disposables: new Ee() };
    s15.set(fe.vscodeWindowId, t2);
    let e = new v2(), i = new v2(), r = new v2();
    function n(o, l) {
      return (typeof o == "number" ? s15.get(o) : void 0) ?? (l ? t2 : void 0);
    }
    return { onDidRegisterWindow: e.event, onWillUnregisterWindow: r.event, onDidUnregisterWindow: i.event, registerWindow(o) {
      if (s15.has(o.vscodeWindowId)) return D2.None;
      let l = new Ee(), a = { window: o, disposables: l.add(new Ee()) };
      return s15.set(o.vscodeWindowId, a), l.add(C(() => {
        s15.delete(o.vscodeWindowId), i.fire(o);
      })), l.add(L(o, Y.BEFORE_UNLOAD, () => {
        r.fire(o);
      })), e.fire(a), l;
    }, getWindows() {
      return s15.values();
    }, getWindowsCount() {
      return s15.size;
    }, getWindowId(o) {
      return o.vscodeWindowId;
    }, hasWindow(o) {
      return s15.has(o);
    }, getWindowById: n, getWindow(o) {
      let l = o;
      if (l?.ownerDocument?.defaultView) return l.ownerDocument.defaultView.window;
      let a = o;
      return a?.view ? a.view.window : fe;
    }, getDocument(o) {
      return be(o).document;
    } };
  })();
  var ss = class {
    constructor(t2, e, i, r) {
      this._node = t2, this._type = e, this._handler = i, this._options = r || false, this._node.addEventListener(this._type, this._handler, this._options);
    }
    dispose() {
      this._handler && (this._node.removeEventListener(this._type, this._handler, this._options), this._node = null, this._handler = null);
    }
  };
  function L(s15, t2, e, i) {
    return new ss(s15, t2, e, i);
  }
  function ya(s15, t2) {
    return function(e) {
      return t2(new qe(s15, e));
    };
  }
  function xa(s15) {
    return function(t2) {
      return s15(new ft(t2));
    };
  }
  var os = function(t2, e, i, r) {
    let n = i;
    return e === "click" || e === "mousedown" || e === "contextmenu" ? n = ya(be(t2), i) : (e === "keydown" || e === "keypress" || e === "keyup") && (n = xa(i)), L(t2, e, n, r);
  };
  var wa;
  var mt;
  var Mr = class extends kr {
    constructor(t2) {
      super(), this.defaultTarget = t2 && be(t2);
    }
    cancelAndSet(t2, e, i) {
      return super.cancelAndSet(t2, e, i ?? this.defaultTarget);
    }
  };
  var Di = class {
    constructor(t2, e = 0) {
      this._runner = t2, this.priority = e, this._canceled = false;
    }
    dispose() {
      this._canceled = true;
    }
    execute() {
      if (!this._canceled) try {
        this._runner();
      } catch (t2) {
        Lt(t2);
      }
    }
    static sort(t2, e) {
      return e.priority - t2.priority;
    }
  };
  (function() {
    let s15 = /* @__PURE__ */ new Map(), t2 = /* @__PURE__ */ new Map(), e = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map(), r = (n) => {
      e.set(n, false);
      let o = s15.get(n) ?? [];
      for (t2.set(n, o), s15.set(n, []), i.set(n, true); o.length > 0; ) o.sort(Di.sort), o.shift().execute();
      i.set(n, false);
    };
    mt = (n, o, l = 0) => {
      let a = Oo(n), u = new Di(o, l), h2 = s15.get(a);
      return h2 || (h2 = [], s15.set(a, h2)), h2.push(u), e.get(a) || (e.set(a, true), n.requestAnimationFrame(() => r(a))), u;
    }, wa = (n, o, l) => {
      let a = Oo(n);
      if (i.get(a)) {
        let u = new Di(o, l), h2 = t2.get(a);
        return h2 || (h2 = [], t2.set(a, h2)), h2.push(u), u;
      } else return mt(n, o, l);
    };
  })();
  var pt = class pt2 {
    constructor(t2, e) {
      this.width = t2;
      this.height = e;
    }
    with(t2 = this.width, e = this.height) {
      return t2 !== this.width || e !== this.height ? new pt2(t2, e) : this;
    }
    static is(t2) {
      return typeof t2 == "object" && typeof t2.height == "number" && typeof t2.width == "number";
    }
    static lift(t2) {
      return t2 instanceof pt2 ? t2 : new pt2(t2.width, t2.height);
    }
    static equals(t2, e) {
      return t2 === e ? true : !t2 || !e ? false : t2.width === e.width && t2.height === e.height;
    }
  };
  pt.None = new pt(0, 0);
  function Fo(s15) {
    let t2 = s15.getBoundingClientRect(), e = be(s15);
    return { left: t2.left + e.scrollX, top: t2.top + e.scrollY, width: t2.width, height: t2.height };
  }
  var Gh = new class {
    constructor() {
      this.mutationObservers = /* @__PURE__ */ new Map();
    }
    observe(s15, t2, e) {
      let i = this.mutationObservers.get(s15);
      i || (i = /* @__PURE__ */ new Map(), this.mutationObservers.set(s15, i));
      let r = Mo(e), n = i.get(r);
      if (n) n.users += 1;
      else {
        let o = new v2(), l = new MutationObserver((u) => o.fire(u));
        l.observe(s15, e);
        let a = n = { users: 1, observer: l, onDidMutate: o.event };
        t2.add(C(() => {
          a.users -= 1, a.users === 0 && (o.dispose(), l.disconnect(), i?.delete(r), i?.size === 0 && this.mutationObservers.delete(s15));
        })), i.set(r, n);
      }
      return n.onDidMutate;
    }
  }();
  var Y = { CLICK: "click", AUXCLICK: "auxclick", DBLCLICK: "dblclick", MOUSE_UP: "mouseup", MOUSE_DOWN: "mousedown", MOUSE_OVER: "mouseover", MOUSE_MOVE: "mousemove", MOUSE_OUT: "mouseout", MOUSE_ENTER: "mouseenter", MOUSE_LEAVE: "mouseleave", MOUSE_WHEEL: "wheel", POINTER_UP: "pointerup", POINTER_DOWN: "pointerdown", POINTER_MOVE: "pointermove", POINTER_LEAVE: "pointerleave", CONTEXT_MENU: "contextmenu", WHEEL: "wheel", KEY_DOWN: "keydown", KEY_PRESS: "keypress", KEY_UP: "keyup", LOAD: "load", BEFORE_UNLOAD: "beforeunload", UNLOAD: "unload", PAGE_SHOW: "pageshow", PAGE_HIDE: "pagehide", PASTE: "paste", ABORT: "abort", ERROR: "error", RESIZE: "resize", SCROLL: "scroll", FULLSCREEN_CHANGE: "fullscreenchange", WK_FULLSCREEN_CHANGE: "webkitfullscreenchange", SELECT: "select", CHANGE: "change", SUBMIT: "submit", RESET: "reset", FOCUS: "focus", FOCUS_IN: "focusin", FOCUS_OUT: "focusout", BLUR: "blur", INPUT: "input", STORAGE: "storage", DRAG_START: "dragstart", DRAG: "drag", DRAG_ENTER: "dragenter", DRAG_LEAVE: "dragleave", DRAG_OVER: "dragover", DROP: "drop", DRAG_END: "dragend", ANIMATION_START: Bt ? "webkitAnimationStart" : "animationstart", ANIMATION_END: Bt ? "webkitAnimationEnd" : "animationend", ANIMATION_ITERATION: Bt ? "webkitAnimationIteration" : "animationiteration" };
  var Da = /([\w\-]+)?(#([\w\-]+))?((\.([\w\-]+))*)/;
  function Ho(s15, t2, e, ...i) {
    let r = Da.exec(t2);
    if (!r) throw new Error("Bad use of emmet");
    let n = r[1] || "div", o;
    return s15 !== "http://www.w3.org/1999/xhtml" ? o = document.createElementNS(s15, n) : o = document.createElement(n), r[3] && (o.id = r[3]), r[4] && (o.className = r[4].replace(/\./g, " ").trim()), e && Object.entries(e).forEach(([l, a]) => {
      typeof a > "u" || (/^on\w+$/.test(l) ? o[l] = a : l === "selected" ? a && o.setAttribute(l, "true") : o.setAttribute(l, a));
    }), o.append(...i), o;
  }
  function Ra(s15, t2, ...e) {
    return Ho("http://www.w3.org/1999/xhtml", s15, t2, ...e);
  }
  Ra.SVG = function(s15, t2, ...e) {
    return Ho("http://www.w3.org/2000/svg", s15, t2, ...e);
  };
  var ls = class {
    constructor(t2) {
      this.domNode = t2;
      this._maxWidth = "";
      this._width = "";
      this._height = "";
      this._top = "";
      this._left = "";
      this._bottom = "";
      this._right = "";
      this._paddingTop = "";
      this._paddingLeft = "";
      this._paddingBottom = "";
      this._paddingRight = "";
      this._fontFamily = "";
      this._fontWeight = "";
      this._fontSize = "";
      this._fontStyle = "";
      this._fontFeatureSettings = "";
      this._fontVariationSettings = "";
      this._textDecoration = "";
      this._lineHeight = "";
      this._letterSpacing = "";
      this._className = "";
      this._display = "";
      this._position = "";
      this._visibility = "";
      this._color = "";
      this._backgroundColor = "";
      this._layerHint = false;
      this._contain = "none";
      this._boxShadow = "";
    }
    setMaxWidth(t2) {
      let e = Ie(t2);
      this._maxWidth !== e && (this._maxWidth = e, this.domNode.style.maxWidth = this._maxWidth);
    }
    setWidth(t2) {
      let e = Ie(t2);
      this._width !== e && (this._width = e, this.domNode.style.width = this._width);
    }
    setHeight(t2) {
      let e = Ie(t2);
      this._height !== e && (this._height = e, this.domNode.style.height = this._height);
    }
    setTop(t2) {
      let e = Ie(t2);
      this._top !== e && (this._top = e, this.domNode.style.top = this._top);
    }
    setLeft(t2) {
      let e = Ie(t2);
      this._left !== e && (this._left = e, this.domNode.style.left = this._left);
    }
    setBottom(t2) {
      let e = Ie(t2);
      this._bottom !== e && (this._bottom = e, this.domNode.style.bottom = this._bottom);
    }
    setRight(t2) {
      let e = Ie(t2);
      this._right !== e && (this._right = e, this.domNode.style.right = this._right);
    }
    setPaddingTop(t2) {
      let e = Ie(t2);
      this._paddingTop !== e && (this._paddingTop = e, this.domNode.style.paddingTop = this._paddingTop);
    }
    setPaddingLeft(t2) {
      let e = Ie(t2);
      this._paddingLeft !== e && (this._paddingLeft = e, this.domNode.style.paddingLeft = this._paddingLeft);
    }
    setPaddingBottom(t2) {
      let e = Ie(t2);
      this._paddingBottom !== e && (this._paddingBottom = e, this.domNode.style.paddingBottom = this._paddingBottom);
    }
    setPaddingRight(t2) {
      let e = Ie(t2);
      this._paddingRight !== e && (this._paddingRight = e, this.domNode.style.paddingRight = this._paddingRight);
    }
    setFontFamily(t2) {
      this._fontFamily !== t2 && (this._fontFamily = t2, this.domNode.style.fontFamily = this._fontFamily);
    }
    setFontWeight(t2) {
      this._fontWeight !== t2 && (this._fontWeight = t2, this.domNode.style.fontWeight = this._fontWeight);
    }
    setFontSize(t2) {
      let e = Ie(t2);
      this._fontSize !== e && (this._fontSize = e, this.domNode.style.fontSize = this._fontSize);
    }
    setFontStyle(t2) {
      this._fontStyle !== t2 && (this._fontStyle = t2, this.domNode.style.fontStyle = this._fontStyle);
    }
    setFontFeatureSettings(t2) {
      this._fontFeatureSettings !== t2 && (this._fontFeatureSettings = t2, this.domNode.style.fontFeatureSettings = this._fontFeatureSettings);
    }
    setFontVariationSettings(t2) {
      this._fontVariationSettings !== t2 && (this._fontVariationSettings = t2, this.domNode.style.fontVariationSettings = this._fontVariationSettings);
    }
    setTextDecoration(t2) {
      this._textDecoration !== t2 && (this._textDecoration = t2, this.domNode.style.textDecoration = this._textDecoration);
    }
    setLineHeight(t2) {
      let e = Ie(t2);
      this._lineHeight !== e && (this._lineHeight = e, this.domNode.style.lineHeight = this._lineHeight);
    }
    setLetterSpacing(t2) {
      let e = Ie(t2);
      this._letterSpacing !== e && (this._letterSpacing = e, this.domNode.style.letterSpacing = this._letterSpacing);
    }
    setClassName(t2) {
      this._className !== t2 && (this._className = t2, this.domNode.className = this._className);
    }
    toggleClassName(t2, e) {
      this.domNode.classList.toggle(t2, e), this._className = this.domNode.className;
    }
    setDisplay(t2) {
      this._display !== t2 && (this._display = t2, this.domNode.style.display = this._display);
    }
    setPosition(t2) {
      this._position !== t2 && (this._position = t2, this.domNode.style.position = this._position);
    }
    setVisibility(t2) {
      this._visibility !== t2 && (this._visibility = t2, this.domNode.style.visibility = this._visibility);
    }
    setColor(t2) {
      this._color !== t2 && (this._color = t2, this.domNode.style.color = this._color);
    }
    setBackgroundColor(t2) {
      this._backgroundColor !== t2 && (this._backgroundColor = t2, this.domNode.style.backgroundColor = this._backgroundColor);
    }
    setLayerHinting(t2) {
      this._layerHint !== t2 && (this._layerHint = t2, this.domNode.style.transform = this._layerHint ? "translate3d(0px, 0px, 0px)" : "");
    }
    setBoxShadow(t2) {
      this._boxShadow !== t2 && (this._boxShadow = t2, this.domNode.style.boxShadow = t2);
    }
    setContain(t2) {
      this._contain !== t2 && (this._contain = t2, this.domNode.style.contain = this._contain);
    }
    setAttribute(t2, e) {
      this.domNode.setAttribute(t2, e);
    }
    removeAttribute(t2) {
      this.domNode.removeAttribute(t2);
    }
    appendChild(t2) {
      this.domNode.appendChild(t2.domNode);
    }
    removeChild(t2) {
      this.domNode.removeChild(t2.domNode);
    }
  };
  function Ie(s15) {
    return typeof s15 == "number" ? `${s15}px` : s15;
  }
  function _t(s15) {
    return new ls(s15);
  }
  var Wt = class {
    constructor() {
      this._hooks = new Ee();
      this._pointerMoveCallback = null;
      this._onStopCallback = null;
    }
    dispose() {
      this.stopMonitoring(false), this._hooks.dispose();
    }
    stopMonitoring(t2, e) {
      if (!this.isMonitoring()) return;
      this._hooks.clear(), this._pointerMoveCallback = null;
      let i = this._onStopCallback;
      this._onStopCallback = null, t2 && i && i(e);
    }
    isMonitoring() {
      return !!this._pointerMoveCallback;
    }
    startMonitoring(t2, e, i, r, n) {
      this.isMonitoring() && this.stopMonitoring(false), this._pointerMoveCallback = r, this._onStopCallback = n;
      let o = t2;
      try {
        t2.setPointerCapture(e), this._hooks.add(C(() => {
          try {
            t2.releasePointerCapture(e);
          } catch {
          }
        }));
      } catch {
        o = be(t2);
      }
      this._hooks.add(L(o, Y.POINTER_MOVE, (l) => {
        if (l.buttons !== i) {
          this.stopMonitoring(true);
          return;
        }
        l.preventDefault(), this._pointerMoveCallback(l);
      })), this._hooks.add(L(o, Y.POINTER_UP, (l) => this.stopMonitoring(true)));
    }
  };
  function Wo(s15, t2, e) {
    let i = null, r = null;
    if (typeof e.value == "function" ? (i = "value", r = e.value, r.length !== 0 && console.warn("Memoize should only be used in functions with zero parameters")) : typeof e.get == "function" && (i = "get", r = e.get), !r) throw new Error("not supported");
    let n = `$memoize$${t2}`;
    e[i] = function(...o) {
      return this.hasOwnProperty(n) || Object.defineProperty(this, n, { configurable: false, enumerable: false, writable: false, value: r.apply(this, o) }), this[n];
    };
  }
  var He;
  ((n) => (n.Tap = "-xterm-gesturetap", n.Change = "-xterm-gesturechange", n.Start = "-xterm-gesturestart", n.End = "-xterm-gesturesend", n.Contextmenu = "-xterm-gesturecontextmenu"))(He ||= {});
  var Q = class Q2 extends D2 {
    constructor() {
      super();
      this.dispatched = false;
      this.targets = new Ct();
      this.ignoreTargets = new Ct();
      this.activeTouches = {}, this.handle = null, this._lastSetTapCountTime = 0, this._register($2.runAndSubscribe(No, ({ window: e, disposables: i }) => {
        i.add(L(e.document, "touchstart", (r) => this.onTouchStart(r), { passive: false })), i.add(L(e.document, "touchend", (r) => this.onTouchEnd(e, r))), i.add(L(e.document, "touchmove", (r) => this.onTouchMove(r), { passive: false }));
      }, { window: fe, disposables: this._store }));
    }
    static addTarget(e) {
      if (!Q2.isTouchDevice()) return D2.None;
      Q2.INSTANCE || (Q2.INSTANCE = Gn(new Q2()));
      let i = Q2.INSTANCE.targets.push(e);
      return C(i);
    }
    static ignoreTarget(e) {
      if (!Q2.isTouchDevice()) return D2.None;
      Q2.INSTANCE || (Q2.INSTANCE = Gn(new Q2()));
      let i = Q2.INSTANCE.ignoreTargets.push(e);
      return C(i);
    }
    static isTouchDevice() {
      return "ontouchstart" in fe || navigator.maxTouchPoints > 0;
    }
    dispose() {
      this.handle && (this.handle.dispose(), this.handle = null), super.dispose();
    }
    onTouchStart(e) {
      let i = Date.now();
      this.handle && (this.handle.dispose(), this.handle = null);
      for (let r = 0, n = e.targetTouches.length; r < n; r++) {
        let o = e.targetTouches.item(r);
        this.activeTouches[o.identifier] = { id: o.identifier, initialTarget: o.target, initialTimeStamp: i, initialPageX: o.pageX, initialPageY: o.pageY, rollingTimestamps: [i], rollingPageX: [o.pageX], rollingPageY: [o.pageY] };
        let l = this.newGestureEvent(He.Start, o.target);
        l.pageX = o.pageX, l.pageY = o.pageY, this.dispatchEvent(l);
      }
      this.dispatched && (e.preventDefault(), e.stopPropagation(), this.dispatched = false);
    }
    onTouchEnd(e, i) {
      let r = Date.now(), n = Object.keys(this.activeTouches).length;
      for (let o = 0, l = i.changedTouches.length; o < l; o++) {
        let a = i.changedTouches.item(o);
        if (!this.activeTouches.hasOwnProperty(String(a.identifier))) {
          console.warn("move of an UNKNOWN touch", a);
          continue;
        }
        let u = this.activeTouches[a.identifier], h2 = Date.now() - u.initialTimeStamp;
        if (h2 < Q2.HOLD_DELAY && Math.abs(u.initialPageX - Se(u.rollingPageX)) < 30 && Math.abs(u.initialPageY - Se(u.rollingPageY)) < 30) {
          let c = this.newGestureEvent(He.Tap, u.initialTarget);
          c.pageX = Se(u.rollingPageX), c.pageY = Se(u.rollingPageY), this.dispatchEvent(c);
        } else if (h2 >= Q2.HOLD_DELAY && Math.abs(u.initialPageX - Se(u.rollingPageX)) < 30 && Math.abs(u.initialPageY - Se(u.rollingPageY)) < 30) {
          let c = this.newGestureEvent(He.Contextmenu, u.initialTarget);
          c.pageX = Se(u.rollingPageX), c.pageY = Se(u.rollingPageY), this.dispatchEvent(c);
        } else if (n === 1) {
          let c = Se(u.rollingPageX), d = Se(u.rollingPageY), _2 = Se(u.rollingTimestamps) - u.rollingTimestamps[0], p2 = c - u.rollingPageX[0], m2 = d - u.rollingPageY[0], f = [...this.targets].filter((A2) => u.initialTarget instanceof Node && A2.contains(u.initialTarget));
          this.inertia(e, f, r, Math.abs(p2) / _2, p2 > 0 ? 1 : -1, c, Math.abs(m2) / _2, m2 > 0 ? 1 : -1, d);
        }
        this.dispatchEvent(this.newGestureEvent(He.End, u.initialTarget)), delete this.activeTouches[a.identifier];
      }
      this.dispatched && (i.preventDefault(), i.stopPropagation(), this.dispatched = false);
    }
    newGestureEvent(e, i) {
      let r = document.createEvent("CustomEvent");
      return r.initEvent(e, false, true), r.initialTarget = i, r.tapCount = 0, r;
    }
    dispatchEvent(e) {
      if (e.type === He.Tap) {
        let i = (/* @__PURE__ */ new Date()).getTime(), r = 0;
        i - this._lastSetTapCountTime > Q2.CLEAR_TAP_COUNT_TIME ? r = 1 : r = 2, this._lastSetTapCountTime = i, e.tapCount = r;
      } else (e.type === He.Change || e.type === He.Contextmenu) && (this._lastSetTapCountTime = 0);
      if (e.initialTarget instanceof Node) {
        for (let r of this.ignoreTargets) if (r.contains(e.initialTarget)) return;
        let i = [];
        for (let r of this.targets) if (r.contains(e.initialTarget)) {
          let n = 0, o = e.initialTarget;
          for (; o && o !== r; ) n++, o = o.parentElement;
          i.push([n, r]);
        }
        i.sort((r, n) => r[0] - n[0]);
        for (let [r, n] of i) n.dispatchEvent(e), this.dispatched = true;
      }
    }
    inertia(e, i, r, n, o, l, a, u, h2) {
      this.handle = mt(e, () => {
        let c = Date.now(), d = c - r, _2 = 0, p2 = 0, m2 = true;
        n += Q2.SCROLL_FRICTION * d, a += Q2.SCROLL_FRICTION * d, n > 0 && (m2 = false, _2 = o * n * d), a > 0 && (m2 = false, p2 = u * a * d);
        let f = this.newGestureEvent(He.Change);
        f.translationX = _2, f.translationY = p2, i.forEach((A2) => A2.dispatchEvent(f)), m2 || this.inertia(e, i, c, n, o, l + _2, a, u, h2 + p2);
      });
    }
    onTouchMove(e) {
      let i = Date.now();
      for (let r = 0, n = e.changedTouches.length; r < n; r++) {
        let o = e.changedTouches.item(r);
        if (!this.activeTouches.hasOwnProperty(String(o.identifier))) {
          console.warn("end of an UNKNOWN touch", o);
          continue;
        }
        let l = this.activeTouches[o.identifier], a = this.newGestureEvent(He.Change, l.initialTarget);
        a.translationX = o.pageX - Se(l.rollingPageX), a.translationY = o.pageY - Se(l.rollingPageY), a.pageX = o.pageX, a.pageY = o.pageY, this.dispatchEvent(a), l.rollingPageX.length > 3 && (l.rollingPageX.shift(), l.rollingPageY.shift(), l.rollingTimestamps.shift()), l.rollingPageX.push(o.pageX), l.rollingPageY.push(o.pageY), l.rollingTimestamps.push(i);
      }
      this.dispatched && (e.preventDefault(), e.stopPropagation(), this.dispatched = false);
    }
  };
  Q.SCROLL_FRICTION = -5e-3, Q.HOLD_DELAY = 700, Q.CLEAR_TAP_COUNT_TIME = 400, M2([Wo], Q, "isTouchDevice", 1);
  var Pr = Q;
  var lt = class extends D2 {
    onclick(t2, e) {
      this._register(L(t2, Y.CLICK, (i) => e(new qe(be(t2), i))));
    }
    onmousedown(t2, e) {
      this._register(L(t2, Y.MOUSE_DOWN, (i) => e(new qe(be(t2), i))));
    }
    onmouseover(t2, e) {
      this._register(L(t2, Y.MOUSE_OVER, (i) => e(new qe(be(t2), i))));
    }
    onmouseleave(t2, e) {
      this._register(L(t2, Y.MOUSE_LEAVE, (i) => e(new qe(be(t2), i))));
    }
    onkeydown(t2, e) {
      this._register(L(t2, Y.KEY_DOWN, (i) => e(new ft(i))));
    }
    onkeyup(t2, e) {
      this._register(L(t2, Y.KEY_UP, (i) => e(new ft(i))));
    }
    oninput(t2, e) {
      this._register(L(t2, Y.INPUT, e));
    }
    onblur(t2, e) {
      this._register(L(t2, Y.BLUR, e));
    }
    onfocus(t2, e) {
      this._register(L(t2, Y.FOCUS, e));
    }
    onchange(t2, e) {
      this._register(L(t2, Y.CHANGE, e));
    }
    ignoreGesture(t2) {
      return Pr.ignoreTarget(t2);
    }
  };
  var Uo = 11;
  var Or = class extends lt {
    constructor(t2) {
      super(), this._onActivate = t2.onActivate, this.bgDomNode = document.createElement("div"), this.bgDomNode.className = "arrow-background", this.bgDomNode.style.position = "absolute", this.bgDomNode.style.width = t2.bgWidth + "px", this.bgDomNode.style.height = t2.bgHeight + "px", typeof t2.top < "u" && (this.bgDomNode.style.top = "0px"), typeof t2.left < "u" && (this.bgDomNode.style.left = "0px"), typeof t2.bottom < "u" && (this.bgDomNode.style.bottom = "0px"), typeof t2.right < "u" && (this.bgDomNode.style.right = "0px"), this.domNode = document.createElement("div"), this.domNode.className = t2.className, this.domNode.style.position = "absolute", this.domNode.style.width = Uo + "px", this.domNode.style.height = Uo + "px", typeof t2.top < "u" && (this.domNode.style.top = t2.top + "px"), typeof t2.left < "u" && (this.domNode.style.left = t2.left + "px"), typeof t2.bottom < "u" && (this.domNode.style.bottom = t2.bottom + "px"), typeof t2.right < "u" && (this.domNode.style.right = t2.right + "px"), this._pointerMoveMonitor = this._register(new Wt()), this._register(os(this.bgDomNode, Y.POINTER_DOWN, (e) => this._arrowPointerDown(e))), this._register(os(this.domNode, Y.POINTER_DOWN, (e) => this._arrowPointerDown(e))), this._pointerdownRepeatTimer = this._register(new Mr()), this._pointerdownScheduleRepeatTimer = this._register(new Ye());
    }
    _arrowPointerDown(t2) {
      if (!t2.target || !(t2.target instanceof Element)) return;
      let e = () => {
        this._pointerdownRepeatTimer.cancelAndSet(() => this._onActivate(), 1e3 / 24, be(t2));
      };
      this._onActivate(), this._pointerdownRepeatTimer.cancel(), this._pointerdownScheduleRepeatTimer.cancelAndSet(e, 200), this._pointerMoveMonitor.startMonitoring(t2.target, t2.pointerId, t2.buttons, (i) => {
      }, () => {
        this._pointerdownRepeatTimer.cancel(), this._pointerdownScheduleRepeatTimer.cancel();
      }), t2.preventDefault();
    }
  };
  var cs = class s9 {
    constructor(t2, e, i, r, n, o, l) {
      this._forceIntegerValues = t2;
      this._scrollStateBrand = void 0;
      this._forceIntegerValues && (e = e | 0, i = i | 0, r = r | 0, n = n | 0, o = o | 0, l = l | 0), this.rawScrollLeft = r, this.rawScrollTop = l, e < 0 && (e = 0), r + e > i && (r = i - e), r < 0 && (r = 0), n < 0 && (n = 0), l + n > o && (l = o - n), l < 0 && (l = 0), this.width = e, this.scrollWidth = i, this.scrollLeft = r, this.height = n, this.scrollHeight = o, this.scrollTop = l;
    }
    equals(t2) {
      return this.rawScrollLeft === t2.rawScrollLeft && this.rawScrollTop === t2.rawScrollTop && this.width === t2.width && this.scrollWidth === t2.scrollWidth && this.scrollLeft === t2.scrollLeft && this.height === t2.height && this.scrollHeight === t2.scrollHeight && this.scrollTop === t2.scrollTop;
    }
    withScrollDimensions(t2, e) {
      return new s9(this._forceIntegerValues, typeof t2.width < "u" ? t2.width : this.width, typeof t2.scrollWidth < "u" ? t2.scrollWidth : this.scrollWidth, e ? this.rawScrollLeft : this.scrollLeft, typeof t2.height < "u" ? t2.height : this.height, typeof t2.scrollHeight < "u" ? t2.scrollHeight : this.scrollHeight, e ? this.rawScrollTop : this.scrollTop);
    }
    withScrollPosition(t2) {
      return new s9(this._forceIntegerValues, this.width, this.scrollWidth, typeof t2.scrollLeft < "u" ? t2.scrollLeft : this.rawScrollLeft, this.height, this.scrollHeight, typeof t2.scrollTop < "u" ? t2.scrollTop : this.rawScrollTop);
    }
    createScrollEvent(t2, e) {
      let i = this.width !== t2.width, r = this.scrollWidth !== t2.scrollWidth, n = this.scrollLeft !== t2.scrollLeft, o = this.height !== t2.height, l = this.scrollHeight !== t2.scrollHeight, a = this.scrollTop !== t2.scrollTop;
      return { inSmoothScrolling: e, oldWidth: t2.width, oldScrollWidth: t2.scrollWidth, oldScrollLeft: t2.scrollLeft, width: this.width, scrollWidth: this.scrollWidth, scrollLeft: this.scrollLeft, oldHeight: t2.height, oldScrollHeight: t2.scrollHeight, oldScrollTop: t2.scrollTop, height: this.height, scrollHeight: this.scrollHeight, scrollTop: this.scrollTop, widthChanged: i, scrollWidthChanged: r, scrollLeftChanged: n, heightChanged: o, scrollHeightChanged: l, scrollTopChanged: a };
    }
  };
  var Ri = class extends D2 {
    constructor(e) {
      super();
      this._scrollableBrand = void 0;
      this._onScroll = this._register(new v2());
      this.onScroll = this._onScroll.event;
      this._smoothScrollDuration = e.smoothScrollDuration, this._scheduleAtNextAnimationFrame = e.scheduleAtNextAnimationFrame, this._state = new cs(e.forceIntegerValues, 0, 0, 0, 0, 0, 0), this._smoothScrolling = null;
    }
    dispose() {
      this._smoothScrolling && (this._smoothScrolling.dispose(), this._smoothScrolling = null), super.dispose();
    }
    setSmoothScrollDuration(e) {
      this._smoothScrollDuration = e;
    }
    validateScrollPosition(e) {
      return this._state.withScrollPosition(e);
    }
    getScrollDimensions() {
      return this._state;
    }
    setScrollDimensions(e, i) {
      let r = this._state.withScrollDimensions(e, i);
      this._setState(r, !!this._smoothScrolling), this._smoothScrolling?.acceptScrollDimensions(this._state);
    }
    getFutureScrollPosition() {
      return this._smoothScrolling ? this._smoothScrolling.to : this._state;
    }
    getCurrentScrollPosition() {
      return this._state;
    }
    setScrollPositionNow(e) {
      let i = this._state.withScrollPosition(e);
      this._smoothScrolling && (this._smoothScrolling.dispose(), this._smoothScrolling = null), this._setState(i, false);
    }
    setScrollPositionSmooth(e, i) {
      if (this._smoothScrollDuration === 0) return this.setScrollPositionNow(e);
      if (this._smoothScrolling) {
        e = { scrollLeft: typeof e.scrollLeft > "u" ? this._smoothScrolling.to.scrollLeft : e.scrollLeft, scrollTop: typeof e.scrollTop > "u" ? this._smoothScrolling.to.scrollTop : e.scrollTop };
        let r = this._state.withScrollPosition(e);
        if (this._smoothScrolling.to.scrollLeft === r.scrollLeft && this._smoothScrolling.to.scrollTop === r.scrollTop) return;
        let n;
        i ? n = new Nr(this._smoothScrolling.from, r, this._smoothScrolling.startTime, this._smoothScrolling.duration) : n = this._smoothScrolling.combine(this._state, r, this._smoothScrollDuration), this._smoothScrolling.dispose(), this._smoothScrolling = n;
      } else {
        let r = this._state.withScrollPosition(e);
        this._smoothScrolling = Nr.start(this._state, r, this._smoothScrollDuration);
      }
      this._smoothScrolling.animationFrameDisposable = this._scheduleAtNextAnimationFrame(() => {
        this._smoothScrolling && (this._smoothScrolling.animationFrameDisposable = null, this._performSmoothScrolling());
      });
    }
    hasPendingScrollAnimation() {
      return !!this._smoothScrolling;
    }
    _performSmoothScrolling() {
      if (!this._smoothScrolling) return;
      let e = this._smoothScrolling.tick(), i = this._state.withScrollPosition(e);
      if (this._setState(i, true), !!this._smoothScrolling) {
        if (e.isDone) {
          this._smoothScrolling.dispose(), this._smoothScrolling = null;
          return;
        }
        this._smoothScrolling.animationFrameDisposable = this._scheduleAtNextAnimationFrame(() => {
          this._smoothScrolling && (this._smoothScrolling.animationFrameDisposable = null, this._performSmoothScrolling());
        });
      }
    }
    _setState(e, i) {
      let r = this._state;
      r.equals(e) || (this._state = e, this._onScroll.fire(this._state.createScrollEvent(r, i)));
    }
  };
  var Br = class {
    constructor(t2, e, i) {
      this.scrollLeft = t2, this.scrollTop = e, this.isDone = i;
    }
  };
  function as(s15, t2) {
    let e = t2 - s15;
    return function(i) {
      return s15 + e * ka(i);
    };
  }
  function La(s15, t2, e) {
    return function(i) {
      return i < e ? s15(i / e) : t2((i - e) / (1 - e));
    };
  }
  var Nr = class s10 {
    constructor(t2, e, i, r) {
      this.from = t2, this.to = e, this.duration = r, this.startTime = i, this.animationFrameDisposable = null, this._initAnimations();
    }
    _initAnimations() {
      this.scrollLeft = this._initAnimation(this.from.scrollLeft, this.to.scrollLeft, this.to.width), this.scrollTop = this._initAnimation(this.from.scrollTop, this.to.scrollTop, this.to.height);
    }
    _initAnimation(t2, e, i) {
      if (Math.abs(t2 - e) > 2.5 * i) {
        let n, o;
        return t2 < e ? (n = t2 + 0.75 * i, o = e - 0.75 * i) : (n = t2 - 0.75 * i, o = e + 0.75 * i), La(as(t2, n), as(o, e), 0.33);
      }
      return as(t2, e);
    }
    dispose() {
      this.animationFrameDisposable !== null && (this.animationFrameDisposable.dispose(), this.animationFrameDisposable = null);
    }
    acceptScrollDimensions(t2) {
      this.to = t2.withScrollPosition(this.to), this._initAnimations();
    }
    tick() {
      return this._tick(Date.now());
    }
    _tick(t2) {
      let e = (t2 - this.startTime) / this.duration;
      if (e < 1) {
        let i = this.scrollLeft(e), r = this.scrollTop(e);
        return new Br(i, r, false);
      }
      return new Br(this.to.scrollLeft, this.to.scrollTop, true);
    }
    combine(t2, e, i) {
      return s10.start(t2, e, i);
    }
    static start(t2, e, i) {
      i = i + 10;
      let r = Date.now() - 10;
      return new s10(t2, e, r, i);
    }
  };
  function Aa(s15) {
    return Math.pow(s15, 3);
  }
  function ka(s15) {
    return 1 - Aa(1 - s15);
  }
  var Fr = class extends D2 {
    constructor(t2, e, i) {
      super(), this._visibility = t2, this._visibleClassName = e, this._invisibleClassName = i, this._domNode = null, this._isVisible = false, this._isNeeded = false, this._rawShouldBeVisible = false, this._shouldBeVisible = false, this._revealTimer = this._register(new Ye());
    }
    setVisibility(t2) {
      this._visibility !== t2 && (this._visibility = t2, this._updateShouldBeVisible());
    }
    setShouldBeVisible(t2) {
      this._rawShouldBeVisible = t2, this._updateShouldBeVisible();
    }
    _applyVisibilitySetting() {
      return this._visibility === 2 ? false : this._visibility === 3 ? true : this._rawShouldBeVisible;
    }
    _updateShouldBeVisible() {
      let t2 = this._applyVisibilitySetting();
      this._shouldBeVisible !== t2 && (this._shouldBeVisible = t2, this.ensureVisibility());
    }
    setIsNeeded(t2) {
      this._isNeeded !== t2 && (this._isNeeded = t2, this.ensureVisibility());
    }
    setDomNode(t2) {
      this._domNode = t2, this._domNode.setClassName(this._invisibleClassName), this.setShouldBeVisible(false);
    }
    ensureVisibility() {
      if (!this._isNeeded) {
        this._hide(false);
        return;
      }
      this._shouldBeVisible ? this._reveal() : this._hide(true);
    }
    _reveal() {
      this._isVisible || (this._isVisible = true, this._revealTimer.setIfNotSet(() => {
        this._domNode?.setClassName(this._visibleClassName);
      }, 0));
    }
    _hide(t2) {
      this._revealTimer.cancel(), this._isVisible && (this._isVisible = false, this._domNode?.setClassName(this._invisibleClassName + (t2 ? " fade" : "")));
    }
  };
  var Ca = 140;
  var Ut = class extends lt {
    constructor(t2) {
      super(), this._lazyRender = t2.lazyRender, this._host = t2.host, this._scrollable = t2.scrollable, this._scrollByPage = t2.scrollByPage, this._scrollbarState = t2.scrollbarState, this._visibilityController = this._register(new Fr(t2.visibility, "visible scrollbar " + t2.extraScrollbarClassName, "invisible scrollbar " + t2.extraScrollbarClassName)), this._visibilityController.setIsNeeded(this._scrollbarState.isNeeded()), this._pointerMoveMonitor = this._register(new Wt()), this._shouldRender = true, this.domNode = _t(document.createElement("div")), this.domNode.setAttribute("role", "presentation"), this.domNode.setAttribute("aria-hidden", "true"), this._visibilityController.setDomNode(this.domNode), this.domNode.setPosition("absolute"), this._register(L(this.domNode.domNode, Y.POINTER_DOWN, (e) => this._domNodePointerDown(e)));
    }
    _createArrow(t2) {
      let e = this._register(new Or(t2));
      this.domNode.domNode.appendChild(e.bgDomNode), this.domNode.domNode.appendChild(e.domNode);
    }
    _createSlider(t2, e, i, r) {
      this.slider = _t(document.createElement("div")), this.slider.setClassName("slider"), this.slider.setPosition("absolute"), this.slider.setTop(t2), this.slider.setLeft(e), typeof i == "number" && this.slider.setWidth(i), typeof r == "number" && this.slider.setHeight(r), this.slider.setLayerHinting(true), this.slider.setContain("strict"), this.domNode.domNode.appendChild(this.slider.domNode), this._register(L(this.slider.domNode, Y.POINTER_DOWN, (n) => {
        n.button === 0 && (n.preventDefault(), this._sliderPointerDown(n));
      })), this.onclick(this.slider.domNode, (n) => {
        n.leftButton && n.stopPropagation();
      });
    }
    _onElementSize(t2) {
      return this._scrollbarState.setVisibleSize(t2) && (this._visibilityController.setIsNeeded(this._scrollbarState.isNeeded()), this._shouldRender = true, this._lazyRender || this.render()), this._shouldRender;
    }
    _onElementScrollSize(t2) {
      return this._scrollbarState.setScrollSize(t2) && (this._visibilityController.setIsNeeded(this._scrollbarState.isNeeded()), this._shouldRender = true, this._lazyRender || this.render()), this._shouldRender;
    }
    _onElementScrollPosition(t2) {
      return this._scrollbarState.setScrollPosition(t2) && (this._visibilityController.setIsNeeded(this._scrollbarState.isNeeded()), this._shouldRender = true, this._lazyRender || this.render()), this._shouldRender;
    }
    beginReveal() {
      this._visibilityController.setShouldBeVisible(true);
    }
    beginHide() {
      this._visibilityController.setShouldBeVisible(false);
    }
    render() {
      this._shouldRender && (this._shouldRender = false, this._renderDomNode(this._scrollbarState.getRectangleLargeSize(), this._scrollbarState.getRectangleSmallSize()), this._updateSlider(this._scrollbarState.getSliderSize(), this._scrollbarState.getArrowSize() + this._scrollbarState.getSliderPosition()));
    }
    _domNodePointerDown(t2) {
      t2.target === this.domNode.domNode && this._onPointerDown(t2);
    }
    delegatePointerDown(t2) {
      let e = this.domNode.domNode.getClientRects()[0].top, i = e + this._scrollbarState.getSliderPosition(), r = e + this._scrollbarState.getSliderPosition() + this._scrollbarState.getSliderSize(), n = this._sliderPointerPosition(t2);
      i <= n && n <= r ? t2.button === 0 && (t2.preventDefault(), this._sliderPointerDown(t2)) : this._onPointerDown(t2);
    }
    _onPointerDown(t2) {
      let e, i;
      if (t2.target === this.domNode.domNode && typeof t2.offsetX == "number" && typeof t2.offsetY == "number") e = t2.offsetX, i = t2.offsetY;
      else {
        let n = Fo(this.domNode.domNode);
        e = t2.pageX - n.left, i = t2.pageY - n.top;
      }
      let r = this._pointerDownRelativePosition(e, i);
      this._setDesiredScrollPositionNow(this._scrollByPage ? this._scrollbarState.getDesiredScrollPositionFromOffsetPaged(r) : this._scrollbarState.getDesiredScrollPositionFromOffset(r)), t2.button === 0 && (t2.preventDefault(), this._sliderPointerDown(t2));
    }
    _sliderPointerDown(t2) {
      if (!t2.target || !(t2.target instanceof Element)) return;
      let e = this._sliderPointerPosition(t2), i = this._sliderOrthogonalPointerPosition(t2), r = this._scrollbarState.clone();
      this.slider.toggleClassName("active", true), this._pointerMoveMonitor.startMonitoring(t2.target, t2.pointerId, t2.buttons, (n) => {
        let o = this._sliderOrthogonalPointerPosition(n), l = Math.abs(o - i);
        if (wr && l > Ca) {
          this._setDesiredScrollPositionNow(r.getScrollPosition());
          return;
        }
        let u = this._sliderPointerPosition(n) - e;
        this._setDesiredScrollPositionNow(r.getDesiredScrollPositionFromDelta(u));
      }, () => {
        this.slider.toggleClassName("active", false), this._host.onDragEnd();
      }), this._host.onDragStart();
    }
    _setDesiredScrollPositionNow(t2) {
      let e = {};
      this.writeScrollPosition(e, t2), this._scrollable.setScrollPositionNow(e);
    }
    updateScrollbarSize(t2) {
      this._updateScrollbarSize(t2), this._scrollbarState.setScrollbarSize(t2), this._shouldRender = true, this._lazyRender || this.render();
    }
    isNeeded() {
      return this._scrollbarState.isNeeded();
    }
  };
  var Kt = class s11 {
    constructor(t2, e, i, r, n, o) {
      this._scrollbarSize = Math.round(e), this._oppositeScrollbarSize = Math.round(i), this._arrowSize = Math.round(t2), this._visibleSize = r, this._scrollSize = n, this._scrollPosition = o, this._computedAvailableSize = 0, this._computedIsNeeded = false, this._computedSliderSize = 0, this._computedSliderRatio = 0, this._computedSliderPosition = 0, this._refreshComputedValues();
    }
    clone() {
      return new s11(this._arrowSize, this._scrollbarSize, this._oppositeScrollbarSize, this._visibleSize, this._scrollSize, this._scrollPosition);
    }
    setVisibleSize(t2) {
      let e = Math.round(t2);
      return this._visibleSize !== e ? (this._visibleSize = e, this._refreshComputedValues(), true) : false;
    }
    setScrollSize(t2) {
      let e = Math.round(t2);
      return this._scrollSize !== e ? (this._scrollSize = e, this._refreshComputedValues(), true) : false;
    }
    setScrollPosition(t2) {
      let e = Math.round(t2);
      return this._scrollPosition !== e ? (this._scrollPosition = e, this._refreshComputedValues(), true) : false;
    }
    setScrollbarSize(t2) {
      this._scrollbarSize = Math.round(t2);
    }
    setOppositeScrollbarSize(t2) {
      this._oppositeScrollbarSize = Math.round(t2);
    }
    static _computeValues(t2, e, i, r, n) {
      let o = Math.max(0, i - t2), l = Math.max(0, o - 2 * e), a = r > 0 && r > i;
      if (!a) return { computedAvailableSize: Math.round(o), computedIsNeeded: a, computedSliderSize: Math.round(l), computedSliderRatio: 0, computedSliderPosition: 0 };
      let u = Math.round(Math.max(20, Math.floor(i * l / r))), h2 = (l - u) / (r - i), c = n * h2;
      return { computedAvailableSize: Math.round(o), computedIsNeeded: a, computedSliderSize: Math.round(u), computedSliderRatio: h2, computedSliderPosition: Math.round(c) };
    }
    _refreshComputedValues() {
      let t2 = s11._computeValues(this._oppositeScrollbarSize, this._arrowSize, this._visibleSize, this._scrollSize, this._scrollPosition);
      this._computedAvailableSize = t2.computedAvailableSize, this._computedIsNeeded = t2.computedIsNeeded, this._computedSliderSize = t2.computedSliderSize, this._computedSliderRatio = t2.computedSliderRatio, this._computedSliderPosition = t2.computedSliderPosition;
    }
    getArrowSize() {
      return this._arrowSize;
    }
    getScrollPosition() {
      return this._scrollPosition;
    }
    getRectangleLargeSize() {
      return this._computedAvailableSize;
    }
    getRectangleSmallSize() {
      return this._scrollbarSize;
    }
    isNeeded() {
      return this._computedIsNeeded;
    }
    getSliderSize() {
      return this._computedSliderSize;
    }
    getSliderPosition() {
      return this._computedSliderPosition;
    }
    getDesiredScrollPositionFromOffset(t2) {
      if (!this._computedIsNeeded) return 0;
      let e = t2 - this._arrowSize - this._computedSliderSize / 2;
      return Math.round(e / this._computedSliderRatio);
    }
    getDesiredScrollPositionFromOffsetPaged(t2) {
      if (!this._computedIsNeeded) return 0;
      let e = t2 - this._arrowSize, i = this._scrollPosition;
      return e < this._computedSliderPosition ? i -= this._visibleSize : i += this._visibleSize, i;
    }
    getDesiredScrollPositionFromDelta(t2) {
      if (!this._computedIsNeeded) return 0;
      let e = this._computedSliderPosition + t2;
      return Math.round(e / this._computedSliderRatio);
    }
  };
  var Wr = class extends Ut {
    constructor(t2, e, i) {
      let r = t2.getScrollDimensions(), n = t2.getCurrentScrollPosition();
      if (super({ lazyRender: e.lazyRender, host: i, scrollbarState: new Kt(e.horizontalHasArrows ? e.arrowSize : 0, e.horizontal === 2 ? 0 : e.horizontalScrollbarSize, e.vertical === 2 ? 0 : e.verticalScrollbarSize, r.width, r.scrollWidth, n.scrollLeft), visibility: e.horizontal, extraScrollbarClassName: "horizontal", scrollable: t2, scrollByPage: e.scrollByPage }), e.horizontalHasArrows) throw new Error("horizontalHasArrows is not supported in xterm.js");
      this._createSlider(Math.floor((e.horizontalScrollbarSize - e.horizontalSliderSize) / 2), 0, void 0, e.horizontalSliderSize);
    }
    _updateSlider(t2, e) {
      this.slider.setWidth(t2), this.slider.setLeft(e);
    }
    _renderDomNode(t2, e) {
      this.domNode.setWidth(t2), this.domNode.setHeight(e), this.domNode.setLeft(0), this.domNode.setBottom(0);
    }
    onDidScroll(t2) {
      return this._shouldRender = this._onElementScrollSize(t2.scrollWidth) || this._shouldRender, this._shouldRender = this._onElementScrollPosition(t2.scrollLeft) || this._shouldRender, this._shouldRender = this._onElementSize(t2.width) || this._shouldRender, this._shouldRender;
    }
    _pointerDownRelativePosition(t2, e) {
      return t2;
    }
    _sliderPointerPosition(t2) {
      return t2.pageX;
    }
    _sliderOrthogonalPointerPosition(t2) {
      return t2.pageY;
    }
    _updateScrollbarSize(t2) {
      this.slider.setHeight(t2);
    }
    writeScrollPosition(t2, e) {
      t2.scrollLeft = e;
    }
    updateOptions(t2) {
      this.updateScrollbarSize(t2.horizontal === 2 ? 0 : t2.horizontalScrollbarSize), this._scrollbarState.setOppositeScrollbarSize(t2.vertical === 2 ? 0 : t2.verticalScrollbarSize), this._visibilityController.setVisibility(t2.horizontal), this._scrollByPage = t2.scrollByPage;
    }
  };
  var Ur = class extends Ut {
    constructor(t2, e, i) {
      let r = t2.getScrollDimensions(), n = t2.getCurrentScrollPosition();
      if (super({ lazyRender: e.lazyRender, host: i, scrollbarState: new Kt(e.verticalHasArrows ? e.arrowSize : 0, e.vertical === 2 ? 0 : e.verticalScrollbarSize, 0, r.height, r.scrollHeight, n.scrollTop), visibility: e.vertical, extraScrollbarClassName: "vertical", scrollable: t2, scrollByPage: e.scrollByPage }), e.verticalHasArrows) throw new Error("horizontalHasArrows is not supported in xterm.js");
      this._createSlider(0, Math.floor((e.verticalScrollbarSize - e.verticalSliderSize) / 2), e.verticalSliderSize, void 0);
    }
    _updateSlider(t2, e) {
      this.slider.setHeight(t2), this.slider.setTop(e);
    }
    _renderDomNode(t2, e) {
      this.domNode.setWidth(e), this.domNode.setHeight(t2), this.domNode.setRight(0), this.domNode.setTop(0);
    }
    onDidScroll(t2) {
      return this._shouldRender = this._onElementScrollSize(t2.scrollHeight) || this._shouldRender, this._shouldRender = this._onElementScrollPosition(t2.scrollTop) || this._shouldRender, this._shouldRender = this._onElementSize(t2.height) || this._shouldRender, this._shouldRender;
    }
    _pointerDownRelativePosition(t2, e) {
      return e;
    }
    _sliderPointerPosition(t2) {
      return t2.pageY;
    }
    _sliderOrthogonalPointerPosition(t2) {
      return t2.pageX;
    }
    _updateScrollbarSize(t2) {
      this.slider.setWidth(t2);
    }
    writeScrollPosition(t2, e) {
      t2.scrollTop = e;
    }
    updateOptions(t2) {
      this.updateScrollbarSize(t2.vertical === 2 ? 0 : t2.verticalScrollbarSize), this._scrollbarState.setOppositeScrollbarSize(0), this._visibilityController.setVisibility(t2.vertical), this._scrollByPage = t2.scrollByPage;
    }
  };
  var Ma = 500;
  var Ko = 50;
  var zo = true;
  var us = class {
    constructor(t2, e, i) {
      this.timestamp = t2, this.deltaX = e, this.deltaY = i, this.score = 0;
    }
  };
  var zr = class zr2 {
    constructor() {
      this._capacity = 5, this._memory = [], this._front = -1, this._rear = -1;
    }
    isPhysicalMouseWheel() {
      if (this._front === -1 && this._rear === -1) return false;
      let t2 = 1, e = 0, i = 1, r = this._rear;
      do {
        let n = r === this._front ? t2 : Math.pow(2, -i);
        if (t2 -= n, e += this._memory[r].score * n, r === this._front) break;
        r = (this._capacity + r - 1) % this._capacity, i++;
      } while (true);
      return e <= 0.5;
    }
    acceptStandardWheelEvent(t2) {
      if (Ti) {
        let e = be(t2.browserEvent), i = mo(e);
        this.accept(Date.now(), t2.deltaX * i, t2.deltaY * i);
      } else this.accept(Date.now(), t2.deltaX, t2.deltaY);
    }
    accept(t2, e, i) {
      let r = null, n = new us(t2, e, i);
      this._front === -1 && this._rear === -1 ? (this._memory[0] = n, this._front = 0, this._rear = 0) : (r = this._memory[this._rear], this._rear = (this._rear + 1) % this._capacity, this._rear === this._front && (this._front = (this._front + 1) % this._capacity), this._memory[this._rear] = n), n.score = this._computeScore(n, r);
    }
    _computeScore(t2, e) {
      if (Math.abs(t2.deltaX) > 0 && Math.abs(t2.deltaY) > 0) return 1;
      let i = 0.5;
      if ((!this._isAlmostInt(t2.deltaX) || !this._isAlmostInt(t2.deltaY)) && (i += 0.25), e) {
        let r = Math.abs(t2.deltaX), n = Math.abs(t2.deltaY), o = Math.abs(e.deltaX), l = Math.abs(e.deltaY), a = Math.max(Math.min(r, o), 1), u = Math.max(Math.min(n, l), 1), h2 = Math.max(r, o), c = Math.max(n, l);
        h2 % a === 0 && c % u === 0 && (i -= 0.5);
      }
      return Math.min(Math.max(i, 0), 1);
    }
    _isAlmostInt(t2) {
      return Math.abs(Math.round(t2) - t2) < 0.01;
    }
  };
  zr.INSTANCE = new zr();
  var hs = zr;
  var ds = class extends lt {
    constructor(e, i, r) {
      super();
      this._onScroll = this._register(new v2());
      this.onScroll = this._onScroll.event;
      this._onWillScroll = this._register(new v2());
      this.onWillScroll = this._onWillScroll.event;
      this._options = Pa(i), this._scrollable = r, this._register(this._scrollable.onScroll((o) => {
        this._onWillScroll.fire(o), this._onDidScroll(o), this._onScroll.fire(o);
      }));
      let n = { onMouseWheel: (o) => this._onMouseWheel(o), onDragStart: () => this._onDragStart(), onDragEnd: () => this._onDragEnd() };
      this._verticalScrollbar = this._register(new Ur(this._scrollable, this._options, n)), this._horizontalScrollbar = this._register(new Wr(this._scrollable, this._options, n)), this._domNode = document.createElement("div"), this._domNode.className = "xterm-scrollable-element " + this._options.className, this._domNode.setAttribute("role", "presentation"), this._domNode.style.position = "relative", this._domNode.appendChild(e), this._domNode.appendChild(this._horizontalScrollbar.domNode.domNode), this._domNode.appendChild(this._verticalScrollbar.domNode.domNode), this._options.useShadows ? (this._leftShadowDomNode = _t(document.createElement("div")), this._leftShadowDomNode.setClassName("shadow"), this._domNode.appendChild(this._leftShadowDomNode.domNode), this._topShadowDomNode = _t(document.createElement("div")), this._topShadowDomNode.setClassName("shadow"), this._domNode.appendChild(this._topShadowDomNode.domNode), this._topLeftShadowDomNode = _t(document.createElement("div")), this._topLeftShadowDomNode.setClassName("shadow"), this._domNode.appendChild(this._topLeftShadowDomNode.domNode)) : (this._leftShadowDomNode = null, this._topShadowDomNode = null, this._topLeftShadowDomNode = null), this._listenOnDomNode = this._options.listenOnDomNode || this._domNode, this._mouseWheelToDispose = [], this._setListeningToMouseWheel(this._options.handleMouseWheel), this.onmouseover(this._listenOnDomNode, (o) => this._onMouseOver(o)), this.onmouseleave(this._listenOnDomNode, (o) => this._onMouseLeave(o)), this._hideTimeout = this._register(new Ye()), this._isDragging = false, this._mouseIsOver = false, this._shouldRender = true, this._revealOnScroll = true;
    }
    get options() {
      return this._options;
    }
    dispose() {
      this._mouseWheelToDispose = Ne(this._mouseWheelToDispose), super.dispose();
    }
    getDomNode() {
      return this._domNode;
    }
    getOverviewRulerLayoutInfo() {
      return { parent: this._domNode, insertBefore: this._verticalScrollbar.domNode.domNode };
    }
    delegateVerticalScrollbarPointerDown(e) {
      this._verticalScrollbar.delegatePointerDown(e);
    }
    getScrollDimensions() {
      return this._scrollable.getScrollDimensions();
    }
    setScrollDimensions(e) {
      this._scrollable.setScrollDimensions(e, false);
    }
    updateClassName(e) {
      this._options.className = e, Te && (this._options.className += " mac"), this._domNode.className = "xterm-scrollable-element " + this._options.className;
    }
    updateOptions(e) {
      typeof e.handleMouseWheel < "u" && (this._options.handleMouseWheel = e.handleMouseWheel, this._setListeningToMouseWheel(this._options.handleMouseWheel)), typeof e.mouseWheelScrollSensitivity < "u" && (this._options.mouseWheelScrollSensitivity = e.mouseWheelScrollSensitivity), typeof e.fastScrollSensitivity < "u" && (this._options.fastScrollSensitivity = e.fastScrollSensitivity), typeof e.scrollPredominantAxis < "u" && (this._options.scrollPredominantAxis = e.scrollPredominantAxis), typeof e.horizontal < "u" && (this._options.horizontal = e.horizontal), typeof e.vertical < "u" && (this._options.vertical = e.vertical), typeof e.horizontalScrollbarSize < "u" && (this._options.horizontalScrollbarSize = e.horizontalScrollbarSize), typeof e.verticalScrollbarSize < "u" && (this._options.verticalScrollbarSize = e.verticalScrollbarSize), typeof e.scrollByPage < "u" && (this._options.scrollByPage = e.scrollByPage), this._horizontalScrollbar.updateOptions(this._options), this._verticalScrollbar.updateOptions(this._options), this._options.lazyRender || this._render();
    }
    setRevealOnScroll(e) {
      this._revealOnScroll = e;
    }
    delegateScrollFromMouseWheelEvent(e) {
      this._onMouseWheel(new xi(e));
    }
    _setListeningToMouseWheel(e) {
      if (this._mouseWheelToDispose.length > 0 !== e && (this._mouseWheelToDispose = Ne(this._mouseWheelToDispose), e)) {
        let r = (n) => {
          this._onMouseWheel(new xi(n));
        };
        this._mouseWheelToDispose.push(L(this._listenOnDomNode, Y.MOUSE_WHEEL, r, { passive: false }));
      }
    }
    _onMouseWheel(e) {
      if (e.browserEvent?.defaultPrevented) return;
      let i = hs.INSTANCE;
      zo && i.acceptStandardWheelEvent(e);
      let r = false;
      if (e.deltaY || e.deltaX) {
        let o = e.deltaY * this._options.mouseWheelScrollSensitivity, l = e.deltaX * this._options.mouseWheelScrollSensitivity;
        this._options.scrollPredominantAxis && (this._options.scrollYToX && l + o === 0 ? l = o = 0 : Math.abs(o) >= Math.abs(l) ? l = 0 : o = 0), this._options.flipAxes && ([o, l] = [l, o]);
        let a = !Te && e.browserEvent && e.browserEvent.shiftKey;
        (this._options.scrollYToX || a) && !l && (l = o, o = 0), e.browserEvent && e.browserEvent.altKey && (l = l * this._options.fastScrollSensitivity, o = o * this._options.fastScrollSensitivity);
        let u = this._scrollable.getFutureScrollPosition(), h2 = {};
        if (o) {
          let c = Ko * o, d = u.scrollTop - (c < 0 ? Math.floor(c) : Math.ceil(c));
          this._verticalScrollbar.writeScrollPosition(h2, d);
        }
        if (l) {
          let c = Ko * l, d = u.scrollLeft - (c < 0 ? Math.floor(c) : Math.ceil(c));
          this._horizontalScrollbar.writeScrollPosition(h2, d);
        }
        h2 = this._scrollable.validateScrollPosition(h2), (u.scrollLeft !== h2.scrollLeft || u.scrollTop !== h2.scrollTop) && (zo && this._options.mouseWheelSmoothScroll && i.isPhysicalMouseWheel() ? this._scrollable.setScrollPositionSmooth(h2) : this._scrollable.setScrollPositionNow(h2), r = true);
      }
      let n = r;
      !n && this._options.alwaysConsumeMouseWheel && (n = true), !n && this._options.consumeMouseWheelIfScrollbarIsNeeded && (this._verticalScrollbar.isNeeded() || this._horizontalScrollbar.isNeeded()) && (n = true), n && (e.preventDefault(), e.stopPropagation());
    }
    _onDidScroll(e) {
      this._shouldRender = this._horizontalScrollbar.onDidScroll(e) || this._shouldRender, this._shouldRender = this._verticalScrollbar.onDidScroll(e) || this._shouldRender, this._options.useShadows && (this._shouldRender = true), this._revealOnScroll && this._reveal(), this._options.lazyRender || this._render();
    }
    renderNow() {
      if (!this._options.lazyRender) throw new Error("Please use `lazyRender` together with `renderNow`!");
      this._render();
    }
    _render() {
      if (this._shouldRender && (this._shouldRender = false, this._horizontalScrollbar.render(), this._verticalScrollbar.render(), this._options.useShadows)) {
        let e = this._scrollable.getCurrentScrollPosition(), i = e.scrollTop > 0, r = e.scrollLeft > 0, n = r ? " left" : "", o = i ? " top" : "", l = r || i ? " top-left-corner" : "";
        this._leftShadowDomNode.setClassName(`shadow${n}`), this._topShadowDomNode.setClassName(`shadow${o}`), this._topLeftShadowDomNode.setClassName(`shadow${l}${o}${n}`);
      }
    }
    _onDragStart() {
      this._isDragging = true, this._reveal();
    }
    _onDragEnd() {
      this._isDragging = false, this._hide();
    }
    _onMouseLeave(e) {
      this._mouseIsOver = false, this._hide();
    }
    _onMouseOver(e) {
      this._mouseIsOver = true, this._reveal();
    }
    _reveal() {
      this._verticalScrollbar.beginReveal(), this._horizontalScrollbar.beginReveal(), this._scheduleHide();
    }
    _hide() {
      !this._mouseIsOver && !this._isDragging && (this._verticalScrollbar.beginHide(), this._horizontalScrollbar.beginHide());
    }
    _scheduleHide() {
      !this._mouseIsOver && !this._isDragging && this._hideTimeout.cancelAndSet(() => this._hide(), Ma);
    }
  };
  var Kr = class extends ds {
    constructor(t2, e, i) {
      super(t2, e, i);
    }
    setScrollPosition(t2) {
      t2.reuseAnimation ? this._scrollable.setScrollPositionSmooth(t2, t2.reuseAnimation) : this._scrollable.setScrollPositionNow(t2);
    }
    getScrollPosition() {
      return this._scrollable.getCurrentScrollPosition();
    }
  };
  function Pa(s15) {
    let t2 = { lazyRender: typeof s15.lazyRender < "u" ? s15.lazyRender : false, className: typeof s15.className < "u" ? s15.className : "", useShadows: typeof s15.useShadows < "u" ? s15.useShadows : true, handleMouseWheel: typeof s15.handleMouseWheel < "u" ? s15.handleMouseWheel : true, flipAxes: typeof s15.flipAxes < "u" ? s15.flipAxes : false, consumeMouseWheelIfScrollbarIsNeeded: typeof s15.consumeMouseWheelIfScrollbarIsNeeded < "u" ? s15.consumeMouseWheelIfScrollbarIsNeeded : false, alwaysConsumeMouseWheel: typeof s15.alwaysConsumeMouseWheel < "u" ? s15.alwaysConsumeMouseWheel : false, scrollYToX: typeof s15.scrollYToX < "u" ? s15.scrollYToX : false, mouseWheelScrollSensitivity: typeof s15.mouseWheelScrollSensitivity < "u" ? s15.mouseWheelScrollSensitivity : 1, fastScrollSensitivity: typeof s15.fastScrollSensitivity < "u" ? s15.fastScrollSensitivity : 5, scrollPredominantAxis: typeof s15.scrollPredominantAxis < "u" ? s15.scrollPredominantAxis : true, mouseWheelSmoothScroll: typeof s15.mouseWheelSmoothScroll < "u" ? s15.mouseWheelSmoothScroll : true, arrowSize: typeof s15.arrowSize < "u" ? s15.arrowSize : 11, listenOnDomNode: typeof s15.listenOnDomNode < "u" ? s15.listenOnDomNode : null, horizontal: typeof s15.horizontal < "u" ? s15.horizontal : 1, horizontalScrollbarSize: typeof s15.horizontalScrollbarSize < "u" ? s15.horizontalScrollbarSize : 10, horizontalSliderSize: typeof s15.horizontalSliderSize < "u" ? s15.horizontalSliderSize : 0, horizontalHasArrows: typeof s15.horizontalHasArrows < "u" ? s15.horizontalHasArrows : false, vertical: typeof s15.vertical < "u" ? s15.vertical : 1, verticalScrollbarSize: typeof s15.verticalScrollbarSize < "u" ? s15.verticalScrollbarSize : 10, verticalHasArrows: typeof s15.verticalHasArrows < "u" ? s15.verticalHasArrows : false, verticalSliderSize: typeof s15.verticalSliderSize < "u" ? s15.verticalSliderSize : 0, scrollByPage: typeof s15.scrollByPage < "u" ? s15.scrollByPage : false };
    return t2.horizontalSliderSize = typeof s15.horizontalSliderSize < "u" ? s15.horizontalSliderSize : t2.horizontalScrollbarSize, t2.verticalSliderSize = typeof s15.verticalSliderSize < "u" ? s15.verticalSliderSize : t2.verticalScrollbarSize, Te && (t2.className += " mac"), t2;
  }
  var zt = class extends D2 {
    constructor(e, i, r, n, o, l, a, u) {
      super();
      this._bufferService = r;
      this._optionsService = a;
      this._renderService = u;
      this._onRequestScrollLines = this._register(new v2());
      this.onRequestScrollLines = this._onRequestScrollLines.event;
      this._isSyncing = false;
      this._isHandlingScroll = false;
      this._suppressOnScrollHandler = false;
      let h2 = this._register(new Ri({ forceIntegerValues: false, smoothScrollDuration: this._optionsService.rawOptions.smoothScrollDuration, scheduleAtNextAnimationFrame: (c) => mt(n.window, c) }));
      this._register(this._optionsService.onSpecificOptionChange("smoothScrollDuration", () => {
        h2.setSmoothScrollDuration(this._optionsService.rawOptions.smoothScrollDuration);
      })), this._scrollableElement = this._register(new Kr(i, { vertical: 1, horizontal: 2, useShadows: false, mouseWheelSmoothScroll: true, ...this._getChangeOptions() }, h2)), this._register(this._optionsService.onMultipleOptionChange(["scrollSensitivity", "fastScrollSensitivity", "overviewRuler"], () => this._scrollableElement.updateOptions(this._getChangeOptions()))), this._register(o.onProtocolChange((c) => {
        this._scrollableElement.updateOptions({ handleMouseWheel: !(c & 16) });
      })), this._scrollableElement.setScrollDimensions({ height: 0, scrollHeight: 0 }), this._register($2.runAndSubscribe(l.onChangeColors, () => {
        this._scrollableElement.getDomNode().style.backgroundColor = l.colors.background.css;
      })), e.appendChild(this._scrollableElement.getDomNode()), this._register(C(() => this._scrollableElement.getDomNode().remove())), this._styleElement = n.mainDocument.createElement("style"), i.appendChild(this._styleElement), this._register(C(() => this._styleElement.remove())), this._register($2.runAndSubscribe(l.onChangeColors, () => {
        this._styleElement.textContent = [".xterm .xterm-scrollable-element > .scrollbar > .slider {", `  background: ${l.colors.scrollbarSliderBackground.css};`, "}", ".xterm .xterm-scrollable-element > .scrollbar > .slider:hover {", `  background: ${l.colors.scrollbarSliderHoverBackground.css};`, "}", ".xterm .xterm-scrollable-element > .scrollbar > .slider.active {", `  background: ${l.colors.scrollbarSliderActiveBackground.css};`, "}"].join(`
`);
      })), this._register(this._bufferService.onResize(() => this.queueSync())), this._register(this._bufferService.buffers.onBufferActivate(() => {
        this._latestYDisp = void 0, this.queueSync();
      })), this._register(this._bufferService.onScroll(() => this._sync())), this._register(this._scrollableElement.onScroll((c) => this._handleScroll(c)));
    }
    scrollLines(e) {
      let i = this._scrollableElement.getScrollPosition();
      this._scrollableElement.setScrollPosition({ reuseAnimation: true, scrollTop: i.scrollTop + e * this._renderService.dimensions.css.cell.height });
    }
    scrollToLine(e, i) {
      i && (this._latestYDisp = e), this._scrollableElement.setScrollPosition({ reuseAnimation: !i, scrollTop: e * this._renderService.dimensions.css.cell.height });
    }
    _getChangeOptions() {
      return { mouseWheelScrollSensitivity: this._optionsService.rawOptions.scrollSensitivity, fastScrollSensitivity: this._optionsService.rawOptions.fastScrollSensitivity, verticalScrollbarSize: this._optionsService.rawOptions.overviewRuler?.width || 14 };
    }
    queueSync(e) {
      e !== void 0 && (this._latestYDisp = e), this._queuedAnimationFrame === void 0 && (this._queuedAnimationFrame = this._renderService.addRefreshCallback(() => {
        this._queuedAnimationFrame = void 0, this._sync(this._latestYDisp);
      }));
    }
    _sync(e = this._bufferService.buffer.ydisp) {
      !this._renderService || this._isSyncing || (this._isSyncing = true, this._suppressOnScrollHandler = true, this._scrollableElement.setScrollDimensions({ height: this._renderService.dimensions.css.canvas.height, scrollHeight: this._renderService.dimensions.css.cell.height * this._bufferService.buffer.lines.length }), this._suppressOnScrollHandler = false, e !== this._latestYDisp && this._scrollableElement.setScrollPosition({ scrollTop: e * this._renderService.dimensions.css.cell.height }), this._isSyncing = false);
    }
    _handleScroll(e) {
      if (!this._renderService || this._isHandlingScroll || this._suppressOnScrollHandler) return;
      this._isHandlingScroll = true;
      let i = Math.round(e.scrollTop / this._renderService.dimensions.css.cell.height), r = i - this._bufferService.buffer.ydisp;
      r !== 0 && (this._latestYDisp = i, this._onRequestScrollLines.fire(r)), this._isHandlingScroll = false;
    }
  };
  zt = M2([S2(2, F2), S2(3, ae), S2(4, rr), S2(5, Re), S2(6, H), S2(7, ce)], zt);
  var Gt = class extends D2 {
    constructor(e, i, r, n, o) {
      super();
      this._screenElement = e;
      this._bufferService = i;
      this._coreBrowserService = r;
      this._decorationService = n;
      this._renderService = o;
      this._decorationElements = /* @__PURE__ */ new Map();
      this._altBufferIsActive = false;
      this._dimensionsChanged = false;
      this._container = document.createElement("div"), this._container.classList.add("xterm-decoration-container"), this._screenElement.appendChild(this._container), this._register(this._renderService.onRenderedViewportChange(() => this._doRefreshDecorations())), this._register(this._renderService.onDimensionsChange(() => {
        this._dimensionsChanged = true, this._queueRefresh();
      })), this._register(this._coreBrowserService.onDprChange(() => this._queueRefresh())), this._register(this._bufferService.buffers.onBufferActivate(() => {
        this._altBufferIsActive = this._bufferService.buffer === this._bufferService.buffers.alt;
      })), this._register(this._decorationService.onDecorationRegistered(() => this._queueRefresh())), this._register(this._decorationService.onDecorationRemoved((l) => this._removeDecoration(l))), this._register(C(() => {
        this._container.remove(), this._decorationElements.clear();
      }));
    }
    _queueRefresh() {
      this._animationFrame === void 0 && (this._animationFrame = this._renderService.addRefreshCallback(() => {
        this._doRefreshDecorations(), this._animationFrame = void 0;
      }));
    }
    _doRefreshDecorations() {
      for (let e of this._decorationService.decorations) this._renderDecoration(e);
      this._dimensionsChanged = false;
    }
    _renderDecoration(e) {
      this._refreshStyle(e), this._dimensionsChanged && this._refreshXPosition(e);
    }
    _createElement(e) {
      let i = this._coreBrowserService.mainDocument.createElement("div");
      i.classList.add("xterm-decoration"), i.classList.toggle("xterm-decoration-top-layer", e?.options?.layer === "top"), i.style.width = `${Math.round((e.options.width || 1) * this._renderService.dimensions.css.cell.width)}px`, i.style.height = `${(e.options.height || 1) * this._renderService.dimensions.css.cell.height}px`, i.style.top = `${(e.marker.line - this._bufferService.buffers.active.ydisp) * this._renderService.dimensions.css.cell.height}px`, i.style.lineHeight = `${this._renderService.dimensions.css.cell.height}px`;
      let r = e.options.x ?? 0;
      return r && r > this._bufferService.cols && (i.style.display = "none"), this._refreshXPosition(e, i), i;
    }
    _refreshStyle(e) {
      let i = e.marker.line - this._bufferService.buffers.active.ydisp;
      if (i < 0 || i >= this._bufferService.rows) e.element && (e.element.style.display = "none", e.onRenderEmitter.fire(e.element));
      else {
        let r = this._decorationElements.get(e);
        r || (r = this._createElement(e), e.element = r, this._decorationElements.set(e, r), this._container.appendChild(r), e.onDispose(() => {
          this._decorationElements.delete(e), r.remove();
        })), r.style.display = this._altBufferIsActive ? "none" : "block", this._altBufferIsActive || (r.style.width = `${Math.round((e.options.width || 1) * this._renderService.dimensions.css.cell.width)}px`, r.style.height = `${(e.options.height || 1) * this._renderService.dimensions.css.cell.height}px`, r.style.top = `${i * this._renderService.dimensions.css.cell.height}px`, r.style.lineHeight = `${this._renderService.dimensions.css.cell.height}px`), e.onRenderEmitter.fire(r);
      }
    }
    _refreshXPosition(e, i = e.element) {
      if (!i) return;
      let r = e.options.x ?? 0;
      (e.options.anchor || "left") === "right" ? i.style.right = r ? `${r * this._renderService.dimensions.css.cell.width}px` : "" : i.style.left = r ? `${r * this._renderService.dimensions.css.cell.width}px` : "";
    }
    _removeDecoration(e) {
      this._decorationElements.get(e)?.remove(), this._decorationElements.delete(e), e.dispose();
    }
  };
  Gt = M2([S2(1, F2), S2(2, ae), S2(3, Be), S2(4, ce)], Gt);
  var Gr = class {
    constructor() {
      this._zones = [];
      this._zonePool = [];
      this._zonePoolIndex = 0;
      this._linePadding = { full: 0, left: 0, center: 0, right: 0 };
    }
    get zones() {
      return this._zonePool.length = Math.min(this._zonePool.length, this._zones.length), this._zones;
    }
    clear() {
      this._zones.length = 0, this._zonePoolIndex = 0;
    }
    addDecoration(t2) {
      if (t2.options.overviewRulerOptions) {
        for (let e of this._zones) if (e.color === t2.options.overviewRulerOptions.color && e.position === t2.options.overviewRulerOptions.position) {
          if (this._lineIntersectsZone(e, t2.marker.line)) return;
          if (this._lineAdjacentToZone(e, t2.marker.line, t2.options.overviewRulerOptions.position)) {
            this._addLineToZone(e, t2.marker.line);
            return;
          }
        }
        if (this._zonePoolIndex < this._zonePool.length) {
          this._zonePool[this._zonePoolIndex].color = t2.options.overviewRulerOptions.color, this._zonePool[this._zonePoolIndex].position = t2.options.overviewRulerOptions.position, this._zonePool[this._zonePoolIndex].startBufferLine = t2.marker.line, this._zonePool[this._zonePoolIndex].endBufferLine = t2.marker.line, this._zones.push(this._zonePool[this._zonePoolIndex++]);
          return;
        }
        this._zones.push({ color: t2.options.overviewRulerOptions.color, position: t2.options.overviewRulerOptions.position, startBufferLine: t2.marker.line, endBufferLine: t2.marker.line }), this._zonePool.push(this._zones[this._zones.length - 1]), this._zonePoolIndex++;
      }
    }
    setPadding(t2) {
      this._linePadding = t2;
    }
    _lineIntersectsZone(t2, e) {
      return e >= t2.startBufferLine && e <= t2.endBufferLine;
    }
    _lineAdjacentToZone(t2, e, i) {
      return e >= t2.startBufferLine - this._linePadding[i || "full"] && e <= t2.endBufferLine + this._linePadding[i || "full"];
    }
    _addLineToZone(t2, e) {
      t2.startBufferLine = Math.min(t2.startBufferLine, e), t2.endBufferLine = Math.max(t2.endBufferLine, e);
    }
  };
  var We = { full: 0, left: 0, center: 0, right: 0 };
  var at = { full: 0, left: 0, center: 0, right: 0 };
  var Li = { full: 0, left: 0, center: 0, right: 0 };
  var bt = class extends D2 {
    constructor(e, i, r, n, o, l, a, u) {
      super();
      this._viewportElement = e;
      this._screenElement = i;
      this._bufferService = r;
      this._decorationService = n;
      this._renderService = o;
      this._optionsService = l;
      this._themeService = a;
      this._coreBrowserService = u;
      this._colorZoneStore = new Gr();
      this._shouldUpdateDimensions = true;
      this._shouldUpdateAnchor = true;
      this._lastKnownBufferLength = 0;
      this._canvas = this._coreBrowserService.mainDocument.createElement("canvas"), this._canvas.classList.add("xterm-decoration-overview-ruler"), this._refreshCanvasDimensions(), this._viewportElement.parentElement?.insertBefore(this._canvas, this._viewportElement), this._register(C(() => this._canvas?.remove()));
      let h2 = this._canvas.getContext("2d");
      if (h2) this._ctx = h2;
      else throw new Error("Ctx cannot be null");
      this._register(this._decorationService.onDecorationRegistered(() => this._queueRefresh(void 0, true))), this._register(this._decorationService.onDecorationRemoved(() => this._queueRefresh(void 0, true))), this._register(this._renderService.onRenderedViewportChange(() => this._queueRefresh())), this._register(this._bufferService.buffers.onBufferActivate(() => {
        this._canvas.style.display = this._bufferService.buffer === this._bufferService.buffers.alt ? "none" : "block";
      })), this._register(this._bufferService.onScroll(() => {
        this._lastKnownBufferLength !== this._bufferService.buffers.normal.lines.length && (this._refreshDrawHeightConstants(), this._refreshColorZonePadding());
      })), this._register(this._renderService.onRender(() => {
        (!this._containerHeight || this._containerHeight !== this._screenElement.clientHeight) && (this._queueRefresh(true), this._containerHeight = this._screenElement.clientHeight);
      })), this._register(this._coreBrowserService.onDprChange(() => this._queueRefresh(true))), this._register(this._optionsService.onSpecificOptionChange("overviewRuler", () => this._queueRefresh(true))), this._register(this._themeService.onChangeColors(() => this._queueRefresh())), this._queueRefresh(true);
    }
    get _width() {
      return this._optionsService.options.overviewRuler?.width || 0;
    }
    _refreshDrawConstants() {
      let e = Math.floor((this._canvas.width - 1) / 3), i = Math.ceil((this._canvas.width - 1) / 3);
      at.full = this._canvas.width, at.left = e, at.center = i, at.right = e, this._refreshDrawHeightConstants(), Li.full = 1, Li.left = 1, Li.center = 1 + at.left, Li.right = 1 + at.left + at.center;
    }
    _refreshDrawHeightConstants() {
      We.full = Math.round(2 * this._coreBrowserService.dpr);
      let e = this._canvas.height / this._bufferService.buffer.lines.length, i = Math.round(Math.max(Math.min(e, 12), 6) * this._coreBrowserService.dpr);
      We.left = i, We.center = i, We.right = i;
    }
    _refreshColorZonePadding() {
      this._colorZoneStore.setPadding({ full: Math.floor(this._bufferService.buffers.active.lines.length / (this._canvas.height - 1) * We.full), left: Math.floor(this._bufferService.buffers.active.lines.length / (this._canvas.height - 1) * We.left), center: Math.floor(this._bufferService.buffers.active.lines.length / (this._canvas.height - 1) * We.center), right: Math.floor(this._bufferService.buffers.active.lines.length / (this._canvas.height - 1) * We.right) }), this._lastKnownBufferLength = this._bufferService.buffers.normal.lines.length;
    }
    _refreshCanvasDimensions() {
      this._canvas.style.width = `${this._width}px`, this._canvas.width = Math.round(this._width * this._coreBrowserService.dpr), this._canvas.style.height = `${this._screenElement.clientHeight}px`, this._canvas.height = Math.round(this._screenElement.clientHeight * this._coreBrowserService.dpr), this._refreshDrawConstants(), this._refreshColorZonePadding();
    }
    _refreshDecorations() {
      this._shouldUpdateDimensions && this._refreshCanvasDimensions(), this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height), this._colorZoneStore.clear();
      for (let i of this._decorationService.decorations) this._colorZoneStore.addDecoration(i);
      this._ctx.lineWidth = 1, this._renderRulerOutline();
      let e = this._colorZoneStore.zones;
      for (let i of e) i.position !== "full" && this._renderColorZone(i);
      for (let i of e) i.position === "full" && this._renderColorZone(i);
      this._shouldUpdateDimensions = false, this._shouldUpdateAnchor = false;
    }
    _renderRulerOutline() {
      this._ctx.fillStyle = this._themeService.colors.overviewRulerBorder.css, this._ctx.fillRect(0, 0, 1, this._canvas.height), this._optionsService.rawOptions.overviewRuler.showTopBorder && this._ctx.fillRect(1, 0, this._canvas.width - 1, 1), this._optionsService.rawOptions.overviewRuler.showBottomBorder && this._ctx.fillRect(1, this._canvas.height - 1, this._canvas.width - 1, this._canvas.height);
    }
    _renderColorZone(e) {
      this._ctx.fillStyle = e.color, this._ctx.fillRect(Li[e.position || "full"], Math.round((this._canvas.height - 1) * (e.startBufferLine / this._bufferService.buffers.active.lines.length) - We[e.position || "full"] / 2), at[e.position || "full"], Math.round((this._canvas.height - 1) * ((e.endBufferLine - e.startBufferLine) / this._bufferService.buffers.active.lines.length) + We[e.position || "full"]));
    }
    _queueRefresh(e, i) {
      this._shouldUpdateDimensions = e || this._shouldUpdateDimensions, this._shouldUpdateAnchor = i || this._shouldUpdateAnchor, this._animationFrame === void 0 && (this._animationFrame = this._coreBrowserService.window.requestAnimationFrame(() => {
        this._refreshDecorations(), this._animationFrame = void 0;
      }));
    }
  };
  bt = M2([S2(2, F2), S2(3, Be), S2(4, ce), S2(5, H), S2(6, Re), S2(7, ae)], bt);
  var b2;
  ((E2) => (E2.NUL = "\0", E2.SOH = "", E2.STX = "", E2.ETX = "", E2.EOT = "", E2.ENQ = "", E2.ACK = "", E2.BEL = "\x07", E2.BS = "\b", E2.HT = "	", E2.LF = `
`, E2.VT = "\v", E2.FF = "\f", E2.CR = "\r", E2.SO = "", E2.SI = "", E2.DLE = "", E2.DC1 = "", E2.DC2 = "", E2.DC3 = "", E2.DC4 = "", E2.NAK = "", E2.SYN = "", E2.ETB = "", E2.CAN = "", E2.EM = "", E2.SUB = "", E2.ESC = "\x1B", E2.FS = "", E2.GS = "", E2.RS = "", E2.US = "", E2.SP = " ", E2.DEL = "\x7F"))(b2 ||= {});
  var Ai;
  ((g2) => (g2.PAD = "\x80", g2.HOP = "\x81", g2.BPH = "\x82", g2.NBH = "\x83", g2.IND = "\x84", g2.NEL = "\x85", g2.SSA = "\x86", g2.ESA = "\x87", g2.HTS = "\x88", g2.HTJ = "\x89", g2.VTS = "\x8A", g2.PLD = "\x8B", g2.PLU = "\x8C", g2.RI = "\x8D", g2.SS2 = "\x8E", g2.SS3 = "\x8F", g2.DCS = "\x90", g2.PU1 = "\x91", g2.PU2 = "\x92", g2.STS = "\x93", g2.CCH = "\x94", g2.MW = "\x95", g2.SPA = "\x96", g2.EPA = "\x97", g2.SOS = "\x98", g2.SGCI = "\x99", g2.SCI = "\x9A", g2.CSI = "\x9B", g2.ST = "\x9C", g2.OSC = "\x9D", g2.PM = "\x9E", g2.APC = "\x9F"))(Ai ||= {});
  var fs;
  ((t2) => t2.ST = `${b2.ESC}\\`)(fs ||= {});
  var $t = class {
    constructor(t2, e, i, r, n, o) {
      this._textarea = t2;
      this._compositionView = e;
      this._bufferService = i;
      this._optionsService = r;
      this._coreService = n;
      this._renderService = o;
      this._isComposing = false, this._isSendingComposition = false, this._compositionPosition = { start: 0, end: 0 }, this._dataAlreadySent = "";
    }
    get isComposing() {
      return this._isComposing;
    }
    compositionstart() {
      this._isComposing = true, this._compositionPosition.start = this._textarea.value.length, this._compositionView.textContent = "", this._dataAlreadySent = "", this._compositionView.classList.add("active");
    }
    compositionupdate(t2) {
      this._compositionView.textContent = t2.data, this.updateCompositionElements(), setTimeout(() => {
        this._compositionPosition.end = this._textarea.value.length;
      }, 0);
    }
    compositionend() {
      this._finalizeComposition(true);
    }
    keydown(t2) {
      if (this._isComposing || this._isSendingComposition) {
        if (t2.keyCode === 20 || t2.keyCode === 229 || t2.keyCode === 16 || t2.keyCode === 17 || t2.keyCode === 18) return false;
        this._finalizeComposition(false);
      }
      return t2.keyCode === 229 ? (this._handleAnyTextareaChanges(), false) : true;
    }
    _finalizeComposition(t2) {
      if (this._compositionView.classList.remove("active"), this._isComposing = false, t2) {
        let e = { start: this._compositionPosition.start, end: this._compositionPosition.end };
        this._isSendingComposition = true, setTimeout(() => {
          if (this._isSendingComposition) {
            this._isSendingComposition = false;
            let i;
            e.start += this._dataAlreadySent.length, this._isComposing ? i = this._textarea.value.substring(e.start, this._compositionPosition.start) : i = this._textarea.value.substring(e.start), i.length > 0 && this._coreService.triggerDataEvent(i, true);
          }
        }, 0);
      } else {
        this._isSendingComposition = false;
        let e = this._textarea.value.substring(this._compositionPosition.start, this._compositionPosition.end);
        this._coreService.triggerDataEvent(e, true);
      }
    }
    _handleAnyTextareaChanges() {
      let t2 = this._textarea.value;
      setTimeout(() => {
        if (!this._isComposing) {
          let e = this._textarea.value, i = e.replace(t2, "");
          this._dataAlreadySent = i, e.length > t2.length ? this._coreService.triggerDataEvent(i, true) : e.length < t2.length ? this._coreService.triggerDataEvent(`${b2.DEL}`, true) : e.length === t2.length && e !== t2 && this._coreService.triggerDataEvent(e, true);
        }
      }, 0);
    }
    updateCompositionElements(t2) {
      if (this._isComposing) {
        if (this._bufferService.buffer.isCursorInViewport) {
          let e = Math.min(this._bufferService.buffer.x, this._bufferService.cols - 1), i = this._renderService.dimensions.css.cell.height, r = this._bufferService.buffer.y * this._renderService.dimensions.css.cell.height, n = e * this._renderService.dimensions.css.cell.width;
          this._compositionView.style.left = n + "px", this._compositionView.style.top = r + "px", this._compositionView.style.height = i + "px", this._compositionView.style.lineHeight = i + "px", this._compositionView.style.fontFamily = this._optionsService.rawOptions.fontFamily, this._compositionView.style.fontSize = this._optionsService.rawOptions.fontSize + "px";
          let o = this._compositionView.getBoundingClientRect();
          this._textarea.style.left = n + "px", this._textarea.style.top = r + "px", this._textarea.style.width = Math.max(o.width, 1) + "px", this._textarea.style.height = Math.max(o.height, 1) + "px", this._textarea.style.lineHeight = o.height + "px";
        }
        t2 || setTimeout(() => this.updateCompositionElements(true), 0);
      }
    }
  };
  $t = M2([S2(2, F2), S2(3, H), S2(4, ge), S2(5, ce)], $t);
  var ue = 0;
  var he = 0;
  var de = 0;
  var J = 0;
  var ps = { css: "#00000000", rgba: 0 };
  var j;
  ((i) => {
    function s15(r, n, o, l) {
      return l !== void 0 ? `#${vt(r)}${vt(n)}${vt(o)}${vt(l)}` : `#${vt(r)}${vt(n)}${vt(o)}`;
    }
    i.toCss = s15;
    function t2(r, n, o, l = 255) {
      return (r << 24 | n << 16 | o << 8 | l) >>> 0;
    }
    i.toRgba = t2;
    function e(r, n, o, l) {
      return { css: i.toCss(r, n, o, l), rgba: i.toRgba(r, n, o, l) };
    }
    i.toColor = e;
  })(j ||= {});
  var U;
  ((l) => {
    function s15(a, u) {
      if (J = (u.rgba & 255) / 255, J === 1) return { css: u.css, rgba: u.rgba };
      let h2 = u.rgba >> 24 & 255, c = u.rgba >> 16 & 255, d = u.rgba >> 8 & 255, _2 = a.rgba >> 24 & 255, p2 = a.rgba >> 16 & 255, m2 = a.rgba >> 8 & 255;
      ue = _2 + Math.round((h2 - _2) * J), he = p2 + Math.round((c - p2) * J), de = m2 + Math.round((d - m2) * J);
      let f = j.toCss(ue, he, de), A2 = j.toRgba(ue, he, de);
      return { css: f, rgba: A2 };
    }
    l.blend = s15;
    function t2(a) {
      return (a.rgba & 255) === 255;
    }
    l.isOpaque = t2;
    function e(a, u, h2) {
      let c = $r.ensureContrastRatio(a.rgba, u.rgba, h2);
      if (c) return j.toColor(c >> 24 & 255, c >> 16 & 255, c >> 8 & 255);
    }
    l.ensureContrastRatio = e;
    function i(a) {
      let u = (a.rgba | 255) >>> 0;
      return [ue, he, de] = $r.toChannels(u), { css: j.toCss(ue, he, de), rgba: u };
    }
    l.opaque = i;
    function r(a, u) {
      return J = Math.round(u * 255), [ue, he, de] = $r.toChannels(a.rgba), { css: j.toCss(ue, he, de, J), rgba: j.toRgba(ue, he, de, J) };
    }
    l.opacity = r;
    function n(a, u) {
      return J = a.rgba & 255, r(a, J * u / 255);
    }
    l.multiplyOpacity = n;
    function o(a) {
      return [a.rgba >> 24 & 255, a.rgba >> 16 & 255, a.rgba >> 8 & 255];
    }
    l.toColorRGB = o;
  })(U ||= {});
  var z2;
  ((i) => {
    let s15, t2;
    try {
      let r = document.createElement("canvas");
      r.width = 1, r.height = 1;
      let n = r.getContext("2d", { willReadFrequently: true });
      n && (s15 = n, s15.globalCompositeOperation = "copy", t2 = s15.createLinearGradient(0, 0, 1, 1));
    } catch {
    }
    function e(r) {
      if (r.match(/#[\da-f]{3,8}/i)) switch (r.length) {
        case 4:
          return ue = parseInt(r.slice(1, 2).repeat(2), 16), he = parseInt(r.slice(2, 3).repeat(2), 16), de = parseInt(r.slice(3, 4).repeat(2), 16), j.toColor(ue, he, de);
        case 5:
          return ue = parseInt(r.slice(1, 2).repeat(2), 16), he = parseInt(r.slice(2, 3).repeat(2), 16), de = parseInt(r.slice(3, 4).repeat(2), 16), J = parseInt(r.slice(4, 5).repeat(2), 16), j.toColor(ue, he, de, J);
        case 7:
          return { css: r, rgba: (parseInt(r.slice(1), 16) << 8 | 255) >>> 0 };
        case 9:
          return { css: r, rgba: parseInt(r.slice(1), 16) >>> 0 };
      }
      let n = r.match(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(,\s*(0|1|\d?\.(\d+))\s*)?\)/);
      if (n) return ue = parseInt(n[1]), he = parseInt(n[2]), de = parseInt(n[3]), J = Math.round((n[5] === void 0 ? 1 : parseFloat(n[5])) * 255), j.toColor(ue, he, de, J);
      if (!s15 || !t2) throw new Error("css.toColor: Unsupported css format");
      if (s15.fillStyle = t2, s15.fillStyle = r, typeof s15.fillStyle != "string") throw new Error("css.toColor: Unsupported css format");
      if (s15.fillRect(0, 0, 1, 1), [ue, he, de, J] = s15.getImageData(0, 0, 1, 1).data, J !== 255) throw new Error("css.toColor: Unsupported css format");
      return { rgba: j.toRgba(ue, he, de, J), css: r };
    }
    i.toColor = e;
  })(z2 ||= {});
  var ve;
  ((e) => {
    function s15(i) {
      return t2(i >> 16 & 255, i >> 8 & 255, i & 255);
    }
    e.relativeLuminance = s15;
    function t2(i, r, n) {
      let o = i / 255, l = r / 255, a = n / 255, u = o <= 0.03928 ? o / 12.92 : Math.pow((o + 0.055) / 1.055, 2.4), h2 = l <= 0.03928 ? l / 12.92 : Math.pow((l + 0.055) / 1.055, 2.4), c = a <= 0.03928 ? a / 12.92 : Math.pow((a + 0.055) / 1.055, 2.4);
      return u * 0.2126 + h2 * 0.7152 + c * 0.0722;
    }
    e.relativeLuminance2 = t2;
  })(ve ||= {});
  var $r;
  ((n) => {
    function s15(o, l) {
      if (J = (l & 255) / 255, J === 1) return l;
      let a = l >> 24 & 255, u = l >> 16 & 255, h2 = l >> 8 & 255, c = o >> 24 & 255, d = o >> 16 & 255, _2 = o >> 8 & 255;
      return ue = c + Math.round((a - c) * J), he = d + Math.round((u - d) * J), de = _2 + Math.round((h2 - _2) * J), j.toRgba(ue, he, de);
    }
    n.blend = s15;
    function t2(o, l, a) {
      let u = ve.relativeLuminance(o >> 8), h2 = ve.relativeLuminance(l >> 8);
      if (Xe(u, h2) < a) {
        if (h2 < u) {
          let p2 = e(o, l, a), m2 = Xe(u, ve.relativeLuminance(p2 >> 8));
          if (m2 < a) {
            let f = i(o, l, a), A2 = Xe(u, ve.relativeLuminance(f >> 8));
            return m2 > A2 ? p2 : f;
          }
          return p2;
        }
        let d = i(o, l, a), _2 = Xe(u, ve.relativeLuminance(d >> 8));
        if (_2 < a) {
          let p2 = e(o, l, a), m2 = Xe(u, ve.relativeLuminance(p2 >> 8));
          return _2 > m2 ? d : p2;
        }
        return d;
      }
    }
    n.ensureContrastRatio = t2;
    function e(o, l, a) {
      let u = o >> 24 & 255, h2 = o >> 16 & 255, c = o >> 8 & 255, d = l >> 24 & 255, _2 = l >> 16 & 255, p2 = l >> 8 & 255, m2 = Xe(ve.relativeLuminance2(d, _2, p2), ve.relativeLuminance2(u, h2, c));
      for (; m2 < a && (d > 0 || _2 > 0 || p2 > 0); ) d -= Math.max(0, Math.ceil(d * 0.1)), _2 -= Math.max(0, Math.ceil(_2 * 0.1)), p2 -= Math.max(0, Math.ceil(p2 * 0.1)), m2 = Xe(ve.relativeLuminance2(d, _2, p2), ve.relativeLuminance2(u, h2, c));
      return (d << 24 | _2 << 16 | p2 << 8 | 255) >>> 0;
    }
    n.reduceLuminance = e;
    function i(o, l, a) {
      let u = o >> 24 & 255, h2 = o >> 16 & 255, c = o >> 8 & 255, d = l >> 24 & 255, _2 = l >> 16 & 255, p2 = l >> 8 & 255, m2 = Xe(ve.relativeLuminance2(d, _2, p2), ve.relativeLuminance2(u, h2, c));
      for (; m2 < a && (d < 255 || _2 < 255 || p2 < 255); ) d = Math.min(255, d + Math.ceil((255 - d) * 0.1)), _2 = Math.min(255, _2 + Math.ceil((255 - _2) * 0.1)), p2 = Math.min(255, p2 + Math.ceil((255 - p2) * 0.1)), m2 = Xe(ve.relativeLuminance2(d, _2, p2), ve.relativeLuminance2(u, h2, c));
      return (d << 24 | _2 << 16 | p2 << 8 | 255) >>> 0;
    }
    n.increaseLuminance = i;
    function r(o) {
      return [o >> 24 & 255, o >> 16 & 255, o >> 8 & 255, o & 255];
    }
    n.toChannels = r;
  })($r ||= {});
  function vt(s15) {
    let t2 = s15.toString(16);
    return t2.length < 2 ? "0" + t2 : t2;
  }
  function Xe(s15, t2) {
    return s15 < t2 ? (t2 + 0.05) / (s15 + 0.05) : (s15 + 0.05) / (t2 + 0.05);
  }
  var Vr = class extends De {
    constructor(e, i, r) {
      super();
      this.content = 0;
      this.combinedData = "";
      this.fg = e.fg, this.bg = e.bg, this.combinedData = i, this._width = r;
    }
    isCombined() {
      return 2097152;
    }
    getWidth() {
      return this._width;
    }
    getChars() {
      return this.combinedData;
    }
    getCode() {
      return 2097151;
    }
    setFromCharData(e) {
      throw new Error("not implemented");
    }
    getAsCharData() {
      return [this.fg, this.getChars(), this.getWidth(), this.getCode()];
    }
  };
  var ct = class {
    constructor(t2) {
      this._bufferService = t2;
      this._characterJoiners = [];
      this._nextCharacterJoinerId = 0;
      this._workCell = new q();
    }
    register(t2) {
      let e = { id: this._nextCharacterJoinerId++, handler: t2 };
      return this._characterJoiners.push(e), e.id;
    }
    deregister(t2) {
      for (let e = 0; e < this._characterJoiners.length; e++) if (this._characterJoiners[e].id === t2) return this._characterJoiners.splice(e, 1), true;
      return false;
    }
    getJoinedCharacters(t2) {
      if (this._characterJoiners.length === 0) return [];
      let e = this._bufferService.buffer.lines.get(t2);
      if (!e || e.length === 0) return [];
      let i = [], r = e.translateToString(true), n = 0, o = 0, l = 0, a = e.getFg(0), u = e.getBg(0);
      for (let h2 = 0; h2 < e.getTrimmedLength(); h2++) if (e.loadCell(h2, this._workCell), this._workCell.getWidth() !== 0) {
        if (this._workCell.fg !== a || this._workCell.bg !== u) {
          if (h2 - n > 1) {
            let c = this._getJoinedRanges(r, l, o, e, n);
            for (let d = 0; d < c.length; d++) i.push(c[d]);
          }
          n = h2, l = o, a = this._workCell.fg, u = this._workCell.bg;
        }
        o += this._workCell.getChars().length || we.length;
      }
      if (this._bufferService.cols - n > 1) {
        let h2 = this._getJoinedRanges(r, l, o, e, n);
        for (let c = 0; c < h2.length; c++) i.push(h2[c]);
      }
      return i;
    }
    _getJoinedRanges(t2, e, i, r, n) {
      let o = t2.substring(e, i), l = [];
      try {
        l = this._characterJoiners[0].handler(o);
      } catch (a) {
        console.error(a);
      }
      for (let a = 1; a < this._characterJoiners.length; a++) try {
        let u = this._characterJoiners[a].handler(o);
        for (let h2 = 0; h2 < u.length; h2++) ct._mergeRanges(l, u[h2]);
      } catch (u) {
        console.error(u);
      }
      return this._stringRangesToCellRanges(l, r, n), l;
    }
    _stringRangesToCellRanges(t2, e, i) {
      let r = 0, n = false, o = 0, l = t2[r];
      if (l) {
        for (let a = i; a < this._bufferService.cols; a++) {
          let u = e.getWidth(a), h2 = e.getString(a).length || we.length;
          if (u !== 0) {
            if (!n && l[0] <= o && (l[0] = a, n = true), l[1] <= o) {
              if (l[1] = a, l = t2[++r], !l) break;
              l[0] <= o ? (l[0] = a, n = true) : n = false;
            }
            o += h2;
          }
        }
        l && (l[1] = this._bufferService.cols);
      }
    }
    static _mergeRanges(t2, e) {
      let i = false;
      for (let r = 0; r < t2.length; r++) {
        let n = t2[r];
        if (i) {
          if (e[1] <= n[0]) return t2[r - 1][1] = e[1], t2;
          if (e[1] <= n[1]) return t2[r - 1][1] = Math.max(e[1], n[1]), t2.splice(r, 1), t2;
          t2.splice(r, 1), r--;
        } else {
          if (e[1] <= n[0]) return t2.splice(r, 0, e), t2;
          if (e[1] <= n[1]) return n[0] = Math.min(e[0], n[0]), t2;
          e[0] < n[1] && (n[0] = Math.min(e[0], n[0]), i = true);
          continue;
        }
      }
      return i ? t2[t2.length - 1][1] = e[1] : t2.push(e), t2;
    }
  };
  ct = M2([S2(0, F2)], ct);
  function Oa(s15) {
    return 57508 <= s15 && s15 <= 57558;
  }
  function Ba(s15) {
    return 9472 <= s15 && s15 <= 9631;
  }
  function $o(s15) {
    return Oa(s15) || Ba(s15);
  }
  function Vo() {
    return { css: { canvas: qr(), cell: qr() }, device: { canvas: qr(), cell: qr(), char: { width: 0, height: 0, left: 0, top: 0 } } };
  }
  function qr() {
    return { width: 0, height: 0 };
  }
  var Vt = class {
    constructor(t2, e, i, r, n, o, l) {
      this._document = t2;
      this._characterJoinerService = e;
      this._optionsService = i;
      this._coreBrowserService = r;
      this._coreService = n;
      this._decorationService = o;
      this._themeService = l;
      this._workCell = new q();
      this._columnSelectMode = false;
      this.defaultSpacing = 0;
    }
    handleSelectionChanged(t2, e, i) {
      this._selectionStart = t2, this._selectionEnd = e, this._columnSelectMode = i;
    }
    createRow(t2, e, i, r, n, o, l, a, u, h2, c) {
      let d = [], _2 = this._characterJoinerService.getJoinedCharacters(e), p2 = this._themeService.colors, m2 = t2.getNoBgTrimmedLength();
      i && m2 < o + 1 && (m2 = o + 1);
      let f, A2 = 0, R = "", O2 = 0, I2 = 0, k2 = 0, P = 0, oe = false, Me = 0, Pe = false, Ke = 0, di = 0, V = [], Qe = h2 !== -1 && c !== -1;
      for (let y2 = 0; y2 < m2; y2++) {
        t2.loadCell(y2, this._workCell);
        let T2 = this._workCell.getWidth();
        if (T2 === 0) continue;
        let g2 = false, w2 = y2 >= di, E2 = y2, x = this._workCell;
        if (_2.length > 0 && y2 === _2[0][0] && w2) {
          let W = _2.shift(), An = this._isCellInSelection(W[0], e);
          for (O2 = W[0] + 1; O2 < W[1]; O2++) w2 &&= An === this._isCellInSelection(O2, e);
          w2 &&= !i || o < W[0] || o >= W[1], w2 ? (g2 = true, x = new Vr(this._workCell, t2.translateToString(true, W[0], W[1]), W[1] - W[0]), E2 = W[1] - 1, T2 = x.getWidth()) : di = W[1];
        }
        let N = this._isCellInSelection(y2, e), Z = i && y2 === o, te = Qe && y2 >= h2 && y2 <= c, Oe = false;
        this._decorationService.forEachDecorationAtCell(y2, e, void 0, (W) => {
          Oe = true;
        });
        let ze = x.getChars() || we;
        if (ze === " " && (x.isUnderline() || x.isOverline()) && (ze = "\xA0"), Ke = T2 * a - u.get(ze, x.isBold(), x.isItalic()), !f) f = this._document.createElement("span");
        else if (A2 && (N && Pe || !N && !Pe && x.bg === I2) && (N && Pe && p2.selectionForeground || x.fg === k2) && x.extended.ext === P && te === oe && Ke === Me && !Z && !g2 && !Oe && w2) {
          x.isInvisible() ? R += we : R += ze, A2++;
          continue;
        } else A2 && (f.textContent = R), f = this._document.createElement("span"), A2 = 0, R = "";
        if (I2 = x.bg, k2 = x.fg, P = x.extended.ext, oe = te, Me = Ke, Pe = N, g2 && o >= y2 && o <= E2 && (o = y2), !this._coreService.isCursorHidden && Z && this._coreService.isCursorInitialized) {
          if (V.push("xterm-cursor"), this._coreBrowserService.isFocused) l && V.push("xterm-cursor-blink"), V.push(r === "bar" ? "xterm-cursor-bar" : r === "underline" ? "xterm-cursor-underline" : "xterm-cursor-block");
          else if (n) switch (n) {
            case "outline":
              V.push("xterm-cursor-outline");
              break;
            case "block":
              V.push("xterm-cursor-block");
              break;
            case "bar":
              V.push("xterm-cursor-bar");
              break;
            case "underline":
              V.push("xterm-cursor-underline");
              break;
            default:
              break;
          }
        }
        if (x.isBold() && V.push("xterm-bold"), x.isItalic() && V.push("xterm-italic"), x.isDim() && V.push("xterm-dim"), x.isInvisible() ? R = we : R = x.getChars() || we, x.isUnderline() && (V.push(`xterm-underline-${x.extended.underlineStyle}`), R === " " && (R = "\xA0"), !x.isUnderlineColorDefault())) if (x.isUnderlineColorRGB()) f.style.textDecorationColor = `rgb(${De.toColorRGB(x.getUnderlineColor()).join(",")})`;
        else {
          let W = x.getUnderlineColor();
          this._optionsService.rawOptions.drawBoldTextInBrightColors && x.isBold() && W < 8 && (W += 8), f.style.textDecorationColor = p2.ansi[W].css;
        }
        x.isOverline() && (V.push("xterm-overline"), R === " " && (R = "\xA0")), x.isStrikethrough() && V.push("xterm-strikethrough"), te && (f.style.textDecoration = "underline");
        let le = x.getFgColor(), et = x.getFgColorMode(), me = x.getBgColor(), ht = x.getBgColorMode(), fi = !!x.isInverse();
        if (fi) {
          let W = le;
          le = me, me = W;
          let An = et;
          et = ht, ht = An;
        }
        let tt, Qi, pi = false;
        this._decorationService.forEachDecorationAtCell(y2, e, void 0, (W) => {
          W.options.layer !== "top" && pi || (W.backgroundColorRGB && (ht = 50331648, me = W.backgroundColorRGB.rgba >> 8 & 16777215, tt = W.backgroundColorRGB), W.foregroundColorRGB && (et = 50331648, le = W.foregroundColorRGB.rgba >> 8 & 16777215, Qi = W.foregroundColorRGB), pi = W.options.layer === "top");
        }), !pi && N && (tt = this._coreBrowserService.isFocused ? p2.selectionBackgroundOpaque : p2.selectionInactiveBackgroundOpaque, me = tt.rgba >> 8 & 16777215, ht = 50331648, pi = true, p2.selectionForeground && (et = 50331648, le = p2.selectionForeground.rgba >> 8 & 16777215, Qi = p2.selectionForeground)), pi && V.push("xterm-decoration-top");
        let it;
        switch (ht) {
          case 16777216:
          case 33554432:
            it = p2.ansi[me], V.push(`xterm-bg-${me}`);
            break;
          case 50331648:
            it = j.toColor(me >> 16, me >> 8 & 255, me & 255), this._addStyle(f, `background-color:#${qo((me >>> 0).toString(16), "0", 6)}`);
            break;
          case 0:
          default:
            fi ? (it = p2.foreground, V.push(`xterm-bg-${257}`)) : it = p2.background;
        }
        switch (tt || x.isDim() && (tt = U.multiplyOpacity(it, 0.5)), et) {
          case 16777216:
          case 33554432:
            x.isBold() && le < 8 && this._optionsService.rawOptions.drawBoldTextInBrightColors && (le += 8), this._applyMinimumContrast(f, it, p2.ansi[le], x, tt, void 0) || V.push(`xterm-fg-${le}`);
            break;
          case 50331648:
            let W = j.toColor(le >> 16 & 255, le >> 8 & 255, le & 255);
            this._applyMinimumContrast(f, it, W, x, tt, Qi) || this._addStyle(f, `color:#${qo(le.toString(16), "0", 6)}`);
            break;
          case 0:
          default:
            this._applyMinimumContrast(f, it, p2.foreground, x, tt, Qi) || fi && V.push(`xterm-fg-${257}`);
        }
        V.length && (f.className = V.join(" "), V.length = 0), !Z && !g2 && !Oe && w2 ? A2++ : f.textContent = R, Ke !== this.defaultSpacing && (f.style.letterSpacing = `${Ke}px`), d.push(f), y2 = E2;
      }
      return f && A2 && (f.textContent = R), d;
    }
    _applyMinimumContrast(t2, e, i, r, n, o) {
      if (this._optionsService.rawOptions.minimumContrastRatio === 1 || $o(r.getCode())) return false;
      let l = this._getContrastCache(r), a;
      if (!n && !o && (a = l.getColor(e.rgba, i.rgba)), a === void 0) {
        let u = this._optionsService.rawOptions.minimumContrastRatio / (r.isDim() ? 2 : 1);
        a = U.ensureContrastRatio(n || e, o || i, u), l.setColor((n || e).rgba, (o || i).rgba, a ?? null);
      }
      return a ? (this._addStyle(t2, `color:${a.css}`), true) : false;
    }
    _getContrastCache(t2) {
      return t2.isDim() ? this._themeService.colors.halfContrastCache : this._themeService.colors.contrastCache;
    }
    _addStyle(t2, e) {
      t2.setAttribute("style", `${t2.getAttribute("style") || ""}${e};`);
    }
    _isCellInSelection(t2, e) {
      let i = this._selectionStart, r = this._selectionEnd;
      return !i || !r ? false : this._columnSelectMode ? i[0] <= r[0] ? t2 >= i[0] && e >= i[1] && t2 < r[0] && e <= r[1] : t2 < i[0] && e >= i[1] && t2 >= r[0] && e <= r[1] : e > i[1] && e < r[1] || i[1] === r[1] && e === i[1] && t2 >= i[0] && t2 < r[0] || i[1] < r[1] && e === r[1] && t2 < r[0] || i[1] < r[1] && e === i[1] && t2 >= i[0];
    }
  };
  Vt = M2([S2(1, or), S2(2, H), S2(3, ae), S2(4, ge), S2(5, Be), S2(6, Re)], Vt);
  function qo(s15, t2, e) {
    for (; s15.length < e; ) s15 = t2 + s15;
    return s15;
  }
  var Yr = class {
    constructor(t2, e) {
      this._flat = new Float32Array(256);
      this._font = "";
      this._fontSize = 0;
      this._weight = "normal";
      this._weightBold = "bold";
      this._measureElements = [];
      this._container = t2.createElement("div"), this._container.classList.add("xterm-width-cache-measure-container"), this._container.setAttribute("aria-hidden", "true"), this._container.style.whiteSpace = "pre", this._container.style.fontKerning = "none";
      let i = t2.createElement("span");
      i.classList.add("xterm-char-measure-element");
      let r = t2.createElement("span");
      r.classList.add("xterm-char-measure-element"), r.style.fontWeight = "bold";
      let n = t2.createElement("span");
      n.classList.add("xterm-char-measure-element"), n.style.fontStyle = "italic";
      let o = t2.createElement("span");
      o.classList.add("xterm-char-measure-element"), o.style.fontWeight = "bold", o.style.fontStyle = "italic", this._measureElements = [i, r, n, o], this._container.appendChild(i), this._container.appendChild(r), this._container.appendChild(n), this._container.appendChild(o), e.appendChild(this._container), this.clear();
    }
    dispose() {
      this._container.remove(), this._measureElements.length = 0, this._holey = void 0;
    }
    clear() {
      this._flat.fill(-9999), this._holey = /* @__PURE__ */ new Map();
    }
    setFont(t2, e, i, r) {
      t2 === this._font && e === this._fontSize && i === this._weight && r === this._weightBold || (this._font = t2, this._fontSize = e, this._weight = i, this._weightBold = r, this._container.style.fontFamily = this._font, this._container.style.fontSize = `${this._fontSize}px`, this._measureElements[0].style.fontWeight = `${i}`, this._measureElements[1].style.fontWeight = `${r}`, this._measureElements[2].style.fontWeight = `${i}`, this._measureElements[3].style.fontWeight = `${r}`, this.clear());
    }
    get(t2, e, i) {
      let r = 0;
      if (!e && !i && t2.length === 1 && (r = t2.charCodeAt(0)) < 256) {
        if (this._flat[r] !== -9999) return this._flat[r];
        let l = this._measure(t2, 0);
        return l > 0 && (this._flat[r] = l), l;
      }
      let n = t2;
      e && (n += "B"), i && (n += "I");
      let o = this._holey.get(n);
      if (o === void 0) {
        let l = 0;
        e && (l |= 1), i && (l |= 2), o = this._measure(t2, l), o > 0 && this._holey.set(n, o);
      }
      return o;
    }
    _measure(t2, e) {
      let i = this._measureElements[e];
      return i.textContent = t2.repeat(32), i.offsetWidth / 32;
    }
  };
  var ms = class {
    constructor() {
      this.clear();
    }
    clear() {
      this.hasSelection = false, this.columnSelectMode = false, this.viewportStartRow = 0, this.viewportEndRow = 0, this.viewportCappedStartRow = 0, this.viewportCappedEndRow = 0, this.startCol = 0, this.endCol = 0, this.selectionStart = void 0, this.selectionEnd = void 0;
    }
    update(t2, e, i, r = false) {
      if (this.selectionStart = e, this.selectionEnd = i, !e || !i || e[0] === i[0] && e[1] === i[1]) {
        this.clear();
        return;
      }
      let n = t2.buffers.active.ydisp, o = e[1] - n, l = i[1] - n, a = Math.max(o, 0), u = Math.min(l, t2.rows - 1);
      if (a >= t2.rows || u < 0) {
        this.clear();
        return;
      }
      this.hasSelection = true, this.columnSelectMode = r, this.viewportStartRow = o, this.viewportEndRow = l, this.viewportCappedStartRow = a, this.viewportCappedEndRow = u, this.startCol = e[0], this.endCol = i[0];
    }
    isCellSelected(t2, e, i) {
      return this.hasSelection ? (i -= t2.buffer.active.viewportY, this.columnSelectMode ? this.startCol <= this.endCol ? e >= this.startCol && i >= this.viewportCappedStartRow && e < this.endCol && i <= this.viewportCappedEndRow : e < this.startCol && i >= this.viewportCappedStartRow && e >= this.endCol && i <= this.viewportCappedEndRow : i > this.viewportStartRow && i < this.viewportEndRow || this.viewportStartRow === this.viewportEndRow && i === this.viewportStartRow && e >= this.startCol && e < this.endCol || this.viewportStartRow < this.viewportEndRow && i === this.viewportEndRow && e < this.endCol || this.viewportStartRow < this.viewportEndRow && i === this.viewportStartRow && e >= this.startCol) : false;
    }
  };
  function Yo() {
    return new ms();
  }
  var _s = "xterm-dom-renderer-owner-";
  var Le = "xterm-rows";
  var jr = "xterm-fg-";
  var jo = "xterm-bg-";
  var ki = "xterm-focus";
  var Xr = "xterm-selection";
  var Na = 1;
  var Yt = class extends D2 {
    constructor(e, i, r, n, o, l, a, u, h2, c, d, _2, p2, m2) {
      super();
      this._terminal = e;
      this._document = i;
      this._element = r;
      this._screenElement = n;
      this._viewportElement = o;
      this._helperContainer = l;
      this._linkifier2 = a;
      this._charSizeService = h2;
      this._optionsService = c;
      this._bufferService = d;
      this._coreService = _2;
      this._coreBrowserService = p2;
      this._themeService = m2;
      this._terminalClass = Na++;
      this._rowElements = [];
      this._selectionRenderModel = Yo();
      this.onRequestRedraw = this._register(new v2()).event;
      this._rowContainer = this._document.createElement("div"), this._rowContainer.classList.add(Le), this._rowContainer.style.lineHeight = "normal", this._rowContainer.setAttribute("aria-hidden", "true"), this._refreshRowElements(this._bufferService.cols, this._bufferService.rows), this._selectionContainer = this._document.createElement("div"), this._selectionContainer.classList.add(Xr), this._selectionContainer.setAttribute("aria-hidden", "true"), this.dimensions = Vo(), this._updateDimensions(), this._register(this._optionsService.onOptionChange(() => this._handleOptionsChanged())), this._register(this._themeService.onChangeColors((f) => this._injectCss(f))), this._injectCss(this._themeService.colors), this._rowFactory = u.createInstance(Vt, document), this._element.classList.add(_s + this._terminalClass), this._screenElement.appendChild(this._rowContainer), this._screenElement.appendChild(this._selectionContainer), this._register(this._linkifier2.onShowLinkUnderline((f) => this._handleLinkHover(f))), this._register(this._linkifier2.onHideLinkUnderline((f) => this._handleLinkLeave(f))), this._register(C(() => {
        this._element.classList.remove(_s + this._terminalClass), this._rowContainer.remove(), this._selectionContainer.remove(), this._widthCache.dispose(), this._themeStyleElement.remove(), this._dimensionsStyleElement.remove();
      })), this._widthCache = new Yr(this._document, this._helperContainer), this._widthCache.setFont(this._optionsService.rawOptions.fontFamily, this._optionsService.rawOptions.fontSize, this._optionsService.rawOptions.fontWeight, this._optionsService.rawOptions.fontWeightBold), this._setDefaultSpacing();
    }
    _updateDimensions() {
      let e = this._coreBrowserService.dpr;
      this.dimensions.device.char.width = this._charSizeService.width * e, this.dimensions.device.char.height = Math.ceil(this._charSizeService.height * e), this.dimensions.device.cell.width = this.dimensions.device.char.width + Math.round(this._optionsService.rawOptions.letterSpacing), this.dimensions.device.cell.height = Math.floor(this.dimensions.device.char.height * this._optionsService.rawOptions.lineHeight), this.dimensions.device.char.left = 0, this.dimensions.device.char.top = 0, this.dimensions.device.canvas.width = this.dimensions.device.cell.width * this._bufferService.cols, this.dimensions.device.canvas.height = this.dimensions.device.cell.height * this._bufferService.rows, this.dimensions.css.canvas.width = Math.round(this.dimensions.device.canvas.width / e), this.dimensions.css.canvas.height = Math.round(this.dimensions.device.canvas.height / e), this.dimensions.css.cell.width = this.dimensions.css.canvas.width / this._bufferService.cols, this.dimensions.css.cell.height = this.dimensions.css.canvas.height / this._bufferService.rows;
      for (let r of this._rowElements) r.style.width = `${this.dimensions.css.canvas.width}px`, r.style.height = `${this.dimensions.css.cell.height}px`, r.style.lineHeight = `${this.dimensions.css.cell.height}px`, r.style.overflow = "hidden";
      this._dimensionsStyleElement || (this._dimensionsStyleElement = this._document.createElement("style"), this._screenElement.appendChild(this._dimensionsStyleElement));
      let i = `${this._terminalSelector} .${Le} span { display: inline-block; height: 100%; vertical-align: top;}`;
      this._dimensionsStyleElement.textContent = i, this._selectionContainer.style.height = this._viewportElement.style.height, this._screenElement.style.width = `${this.dimensions.css.canvas.width}px`, this._screenElement.style.height = `${this.dimensions.css.canvas.height}px`;
    }
    _injectCss(e) {
      this._themeStyleElement || (this._themeStyleElement = this._document.createElement("style"), this._screenElement.appendChild(this._themeStyleElement));
      let i = `${this._terminalSelector} .${Le} { pointer-events: none; color: ${e.foreground.css}; font-family: ${this._optionsService.rawOptions.fontFamily}; font-size: ${this._optionsService.rawOptions.fontSize}px; font-kerning: none; white-space: pre}`;
      i += `${this._terminalSelector} .${Le} .xterm-dim { color: ${U.multiplyOpacity(e.foreground, 0.5).css};}`, i += `${this._terminalSelector} span:not(.xterm-bold) { font-weight: ${this._optionsService.rawOptions.fontWeight};}${this._terminalSelector} span.xterm-bold { font-weight: ${this._optionsService.rawOptions.fontWeightBold};}${this._terminalSelector} span.xterm-italic { font-style: italic;}`;
      let r = `blink_underline_${this._terminalClass}`, n = `blink_bar_${this._terminalClass}`, o = `blink_block_${this._terminalClass}`;
      i += `@keyframes ${r} { 50% {  border-bottom-style: hidden; }}`, i += `@keyframes ${n} { 50% {  box-shadow: none; }}`, i += `@keyframes ${o} { 0% {  background-color: ${e.cursor.css};  color: ${e.cursorAccent.css}; } 50% {  background-color: inherit;  color: ${e.cursor.css}; }}`, i += `${this._terminalSelector} .${Le}.${ki} .xterm-cursor.xterm-cursor-blink.xterm-cursor-underline { animation: ${r} 1s step-end infinite;}${this._terminalSelector} .${Le}.${ki} .xterm-cursor.xterm-cursor-blink.xterm-cursor-bar { animation: ${n} 1s step-end infinite;}${this._terminalSelector} .${Le}.${ki} .xterm-cursor.xterm-cursor-blink.xterm-cursor-block { animation: ${o} 1s step-end infinite;}${this._terminalSelector} .${Le} .xterm-cursor.xterm-cursor-block { background-color: ${e.cursor.css}; color: ${e.cursorAccent.css};}${this._terminalSelector} .${Le} .xterm-cursor.xterm-cursor-block:not(.xterm-cursor-blink) { background-color: ${e.cursor.css} !important; color: ${e.cursorAccent.css} !important;}${this._terminalSelector} .${Le} .xterm-cursor.xterm-cursor-outline { outline: 1px solid ${e.cursor.css}; outline-offset: -1px;}${this._terminalSelector} .${Le} .xterm-cursor.xterm-cursor-bar { box-shadow: ${this._optionsService.rawOptions.cursorWidth}px 0 0 ${e.cursor.css} inset;}${this._terminalSelector} .${Le} .xterm-cursor.xterm-cursor-underline { border-bottom: 1px ${e.cursor.css}; border-bottom-style: solid; height: calc(100% - 1px);}`, i += `${this._terminalSelector} .${Xr} { position: absolute; top: 0; left: 0; z-index: 1; pointer-events: none;}${this._terminalSelector}.focus .${Xr} div { position: absolute; background-color: ${e.selectionBackgroundOpaque.css};}${this._terminalSelector} .${Xr} div { position: absolute; background-color: ${e.selectionInactiveBackgroundOpaque.css};}`;
      for (let [l, a] of e.ansi.entries()) i += `${this._terminalSelector} .${jr}${l} { color: ${a.css}; }${this._terminalSelector} .${jr}${l}.xterm-dim { color: ${U.multiplyOpacity(a, 0.5).css}; }${this._terminalSelector} .${jo}${l} { background-color: ${a.css}; }`;
      i += `${this._terminalSelector} .${jr}${257} { color: ${U.opaque(e.background).css}; }${this._terminalSelector} .${jr}${257}.xterm-dim { color: ${U.multiplyOpacity(U.opaque(e.background), 0.5).css}; }${this._terminalSelector} .${jo}${257} { background-color: ${e.foreground.css}; }`, this._themeStyleElement.textContent = i;
    }
    _setDefaultSpacing() {
      let e = this.dimensions.css.cell.width - this._widthCache.get("W", false, false);
      this._rowContainer.style.letterSpacing = `${e}px`, this._rowFactory.defaultSpacing = e;
    }
    handleDevicePixelRatioChange() {
      this._updateDimensions(), this._widthCache.clear(), this._setDefaultSpacing();
    }
    _refreshRowElements(e, i) {
      for (let r = this._rowElements.length; r <= i; r++) {
        let n = this._document.createElement("div");
        this._rowContainer.appendChild(n), this._rowElements.push(n);
      }
      for (; this._rowElements.length > i; ) this._rowContainer.removeChild(this._rowElements.pop());
    }
    handleResize(e, i) {
      this._refreshRowElements(e, i), this._updateDimensions(), this.handleSelectionChanged(this._selectionRenderModel.selectionStart, this._selectionRenderModel.selectionEnd, this._selectionRenderModel.columnSelectMode);
    }
    handleCharSizeChanged() {
      this._updateDimensions(), this._widthCache.clear(), this._setDefaultSpacing();
    }
    handleBlur() {
      this._rowContainer.classList.remove(ki), this.renderRows(0, this._bufferService.rows - 1);
    }
    handleFocus() {
      this._rowContainer.classList.add(ki), this.renderRows(this._bufferService.buffer.y, this._bufferService.buffer.y);
    }
    handleSelectionChanged(e, i, r) {
      if (this._selectionContainer.replaceChildren(), this._rowFactory.handleSelectionChanged(e, i, r), this.renderRows(0, this._bufferService.rows - 1), !e || !i || (this._selectionRenderModel.update(this._terminal, e, i, r), !this._selectionRenderModel.hasSelection)) return;
      let n = this._selectionRenderModel.viewportStartRow, o = this._selectionRenderModel.viewportEndRow, l = this._selectionRenderModel.viewportCappedStartRow, a = this._selectionRenderModel.viewportCappedEndRow, u = this._document.createDocumentFragment();
      if (r) {
        let h2 = e[0] > i[0];
        u.appendChild(this._createSelectionElement(l, h2 ? i[0] : e[0], h2 ? e[0] : i[0], a - l + 1));
      } else {
        let h2 = n === l ? e[0] : 0, c = l === o ? i[0] : this._bufferService.cols;
        u.appendChild(this._createSelectionElement(l, h2, c));
        let d = a - l - 1;
        if (u.appendChild(this._createSelectionElement(l + 1, 0, this._bufferService.cols, d)), l !== a) {
          let _2 = o === a ? i[0] : this._bufferService.cols;
          u.appendChild(this._createSelectionElement(a, 0, _2));
        }
      }
      this._selectionContainer.appendChild(u);
    }
    _createSelectionElement(e, i, r, n = 1) {
      let o = this._document.createElement("div"), l = i * this.dimensions.css.cell.width, a = this.dimensions.css.cell.width * (r - i);
      return l + a > this.dimensions.css.canvas.width && (a = this.dimensions.css.canvas.width - l), o.style.height = `${n * this.dimensions.css.cell.height}px`, o.style.top = `${e * this.dimensions.css.cell.height}px`, o.style.left = `${l}px`, o.style.width = `${a}px`, o;
    }
    handleCursorMove() {
    }
    _handleOptionsChanged() {
      this._updateDimensions(), this._injectCss(this._themeService.colors), this._widthCache.setFont(this._optionsService.rawOptions.fontFamily, this._optionsService.rawOptions.fontSize, this._optionsService.rawOptions.fontWeight, this._optionsService.rawOptions.fontWeightBold), this._setDefaultSpacing();
    }
    clear() {
      for (let e of this._rowElements) e.replaceChildren();
    }
    renderRows(e, i) {
      let r = this._bufferService.buffer, n = r.ybase + r.y, o = Math.min(r.x, this._bufferService.cols - 1), l = this._coreService.decPrivateModes.cursorBlink ?? this._optionsService.rawOptions.cursorBlink, a = this._coreService.decPrivateModes.cursorStyle ?? this._optionsService.rawOptions.cursorStyle, u = this._optionsService.rawOptions.cursorInactiveStyle;
      for (let h2 = e; h2 <= i; h2++) {
        let c = h2 + r.ydisp, d = this._rowElements[h2], _2 = r.lines.get(c);
        if (!d || !_2) break;
        d.replaceChildren(...this._rowFactory.createRow(_2, c, c === n, a, u, o, l, this.dimensions.css.cell.width, this._widthCache, -1, -1));
      }
    }
    get _terminalSelector() {
      return `.${_s}${this._terminalClass}`;
    }
    _handleLinkHover(e) {
      this._setCellUnderline(e.x1, e.x2, e.y1, e.y2, e.cols, true);
    }
    _handleLinkLeave(e) {
      this._setCellUnderline(e.x1, e.x2, e.y1, e.y2, e.cols, false);
    }
    _setCellUnderline(e, i, r, n, o, l) {
      r < 0 && (e = 0), n < 0 && (i = 0);
      let a = this._bufferService.rows - 1;
      r = Math.max(Math.min(r, a), 0), n = Math.max(Math.min(n, a), 0), o = Math.min(o, this._bufferService.cols);
      let u = this._bufferService.buffer, h2 = u.ybase + u.y, c = Math.min(u.x, o - 1), d = this._optionsService.rawOptions.cursorBlink, _2 = this._optionsService.rawOptions.cursorStyle, p2 = this._optionsService.rawOptions.cursorInactiveStyle;
      for (let m2 = r; m2 <= n; ++m2) {
        let f = m2 + u.ydisp, A2 = this._rowElements[m2], R = u.lines.get(f);
        if (!A2 || !R) break;
        A2.replaceChildren(...this._rowFactory.createRow(R, f, f === h2, _2, p2, c, d, this.dimensions.css.cell.width, this._widthCache, l ? m2 === r ? e : 0 : -1, l ? (m2 === n ? i : o) - 1 : -1));
      }
    }
  };
  Yt = M2([S2(7, xt), S2(8, nt), S2(9, H), S2(10, F2), S2(11, ge), S2(12, ae), S2(13, Re)], Yt);
  var jt = class extends D2 {
    constructor(e, i, r) {
      super();
      this._optionsService = r;
      this.width = 0;
      this.height = 0;
      this._onCharSizeChange = this._register(new v2());
      this.onCharSizeChange = this._onCharSizeChange.event;
      try {
        this._measureStrategy = this._register(new vs(this._optionsService));
      } catch {
        this._measureStrategy = this._register(new bs(e, i, this._optionsService));
      }
      this._register(this._optionsService.onMultipleOptionChange(["fontFamily", "fontSize"], () => this.measure()));
    }
    get hasValidSize() {
      return this.width > 0 && this.height > 0;
    }
    measure() {
      let e = this._measureStrategy.measure();
      (e.width !== this.width || e.height !== this.height) && (this.width = e.width, this.height = e.height, this._onCharSizeChange.fire());
    }
  };
  jt = M2([S2(2, H)], jt);
  var Zr = class extends D2 {
    constructor() {
      super(...arguments);
      this._result = { width: 0, height: 0 };
    }
    _validateAndSet(e, i) {
      e !== void 0 && e > 0 && i !== void 0 && i > 0 && (this._result.width = e, this._result.height = i);
    }
  };
  var bs = class extends Zr {
    constructor(e, i, r) {
      super();
      this._document = e;
      this._parentElement = i;
      this._optionsService = r;
      this._measureElement = this._document.createElement("span"), this._measureElement.classList.add("xterm-char-measure-element"), this._measureElement.textContent = "W".repeat(32), this._measureElement.setAttribute("aria-hidden", "true"), this._measureElement.style.whiteSpace = "pre", this._measureElement.style.fontKerning = "none", this._parentElement.appendChild(this._measureElement);
    }
    measure() {
      return this._measureElement.style.fontFamily = this._optionsService.rawOptions.fontFamily, this._measureElement.style.fontSize = `${this._optionsService.rawOptions.fontSize}px`, this._validateAndSet(Number(this._measureElement.offsetWidth) / 32, Number(this._measureElement.offsetHeight)), this._result;
    }
  };
  var vs = class extends Zr {
    constructor(e) {
      super();
      this._optionsService = e;
      this._canvas = new OffscreenCanvas(100, 100), this._ctx = this._canvas.getContext("2d");
      let i = this._ctx.measureText("W");
      if (!("width" in i && "fontBoundingBoxAscent" in i && "fontBoundingBoxDescent" in i)) throw new Error("Required font metrics not supported");
    }
    measure() {
      this._ctx.font = `${this._optionsService.rawOptions.fontSize}px ${this._optionsService.rawOptions.fontFamily}`;
      let e = this._ctx.measureText("W");
      return this._validateAndSet(e.width, e.fontBoundingBoxAscent + e.fontBoundingBoxDescent), this._result;
    }
  };
  var Jr = class extends D2 {
    constructor(e, i, r) {
      super();
      this._textarea = e;
      this._window = i;
      this.mainDocument = r;
      this._isFocused = false;
      this._cachedIsFocused = void 0;
      this._screenDprMonitor = this._register(new gs(this._window));
      this._onDprChange = this._register(new v2());
      this.onDprChange = this._onDprChange.event;
      this._onWindowChange = this._register(new v2());
      this.onWindowChange = this._onWindowChange.event;
      this._register(this.onWindowChange((n) => this._screenDprMonitor.setWindow(n))), this._register($2.forward(this._screenDprMonitor.onDprChange, this._onDprChange)), this._register(L(this._textarea, "focus", () => this._isFocused = true)), this._register(L(this._textarea, "blur", () => this._isFocused = false));
    }
    get window() {
      return this._window;
    }
    set window(e) {
      this._window !== e && (this._window = e, this._onWindowChange.fire(this._window));
    }
    get dpr() {
      return this.window.devicePixelRatio;
    }
    get isFocused() {
      return this._cachedIsFocused === void 0 && (this._cachedIsFocused = this._isFocused && this._textarea.ownerDocument.hasFocus(), queueMicrotask(() => this._cachedIsFocused = void 0)), this._cachedIsFocused;
    }
  };
  var gs = class extends D2 {
    constructor(e) {
      super();
      this._parentWindow = e;
      this._windowResizeListener = this._register(new ye());
      this._onDprChange = this._register(new v2());
      this.onDprChange = this._onDprChange.event;
      this._outerListener = () => this._setDprAndFireIfDiffers(), this._currentDevicePixelRatio = this._parentWindow.devicePixelRatio, this._updateDpr(), this._setWindowResizeListener(), this._register(C(() => this.clearListener()));
    }
    setWindow(e) {
      this._parentWindow = e, this._setWindowResizeListener(), this._setDprAndFireIfDiffers();
    }
    _setWindowResizeListener() {
      this._windowResizeListener.value = L(this._parentWindow, "resize", () => this._setDprAndFireIfDiffers());
    }
    _setDprAndFireIfDiffers() {
      this._parentWindow.devicePixelRatio !== this._currentDevicePixelRatio && this._onDprChange.fire(this._parentWindow.devicePixelRatio), this._updateDpr();
    }
    _updateDpr() {
      this._outerListener && (this._resolutionMediaMatchList?.removeListener(this._outerListener), this._currentDevicePixelRatio = this._parentWindow.devicePixelRatio, this._resolutionMediaMatchList = this._parentWindow.matchMedia(`screen and (resolution: ${this._parentWindow.devicePixelRatio}dppx)`), this._resolutionMediaMatchList.addListener(this._outerListener));
    }
    clearListener() {
      !this._resolutionMediaMatchList || !this._outerListener || (this._resolutionMediaMatchList.removeListener(this._outerListener), this._resolutionMediaMatchList = void 0, this._outerListener = void 0);
    }
  };
  var Qr = class extends D2 {
    constructor() {
      super();
      this.linkProviders = [];
      this._register(C(() => this.linkProviders.length = 0));
    }
    registerLinkProvider(e) {
      return this.linkProviders.push(e), { dispose: () => {
        let i = this.linkProviders.indexOf(e);
        i !== -1 && this.linkProviders.splice(i, 1);
      } };
    }
  };
  function Ci(s15, t2, e) {
    let i = e.getBoundingClientRect(), r = s15.getComputedStyle(e), n = parseInt(r.getPropertyValue("padding-left")), o = parseInt(r.getPropertyValue("padding-top"));
    return [t2.clientX - i.left - n, t2.clientY - i.top - o];
  }
  function Xo(s15, t2, e, i, r, n, o, l, a) {
    if (!n) return;
    let u = Ci(s15, t2, e);
    if (u) return u[0] = Math.ceil((u[0] + (a ? o / 2 : 0)) / o), u[1] = Math.ceil(u[1] / l), u[0] = Math.min(Math.max(u[0], 1), i + (a ? 1 : 0)), u[1] = Math.min(Math.max(u[1], 1), r), u;
  }
  var Xt = class {
    constructor(t2, e) {
      this._renderService = t2;
      this._charSizeService = e;
    }
    getCoords(t2, e, i, r, n) {
      return Xo(window, t2, e, i, r, this._charSizeService.hasValidSize, this._renderService.dimensions.css.cell.width, this._renderService.dimensions.css.cell.height, n);
    }
    getMouseReportCoords(t2, e) {
      let i = Ci(window, t2, e);
      if (this._charSizeService.hasValidSize) return i[0] = Math.min(Math.max(i[0], 0), this._renderService.dimensions.css.canvas.width - 1), i[1] = Math.min(Math.max(i[1], 0), this._renderService.dimensions.css.canvas.height - 1), { col: Math.floor(i[0] / this._renderService.dimensions.css.cell.width), row: Math.floor(i[1] / this._renderService.dimensions.css.cell.height), x: Math.floor(i[0]), y: Math.floor(i[1]) };
    }
  };
  Xt = M2([S2(0, ce), S2(1, nt)], Xt);
  var en = class {
    constructor(t2, e) {
      this._renderCallback = t2;
      this._coreBrowserService = e;
      this._refreshCallbacks = [];
    }
    dispose() {
      this._animationFrame && (this._coreBrowserService.window.cancelAnimationFrame(this._animationFrame), this._animationFrame = void 0);
    }
    addRefreshCallback(t2) {
      return this._refreshCallbacks.push(t2), this._animationFrame || (this._animationFrame = this._coreBrowserService.window.requestAnimationFrame(() => this._innerRefresh())), this._animationFrame;
    }
    refresh(t2, e, i) {
      this._rowCount = i, t2 = t2 !== void 0 ? t2 : 0, e = e !== void 0 ? e : this._rowCount - 1, this._rowStart = this._rowStart !== void 0 ? Math.min(this._rowStart, t2) : t2, this._rowEnd = this._rowEnd !== void 0 ? Math.max(this._rowEnd, e) : e, !this._animationFrame && (this._animationFrame = this._coreBrowserService.window.requestAnimationFrame(() => this._innerRefresh()));
    }
    _innerRefresh() {
      if (this._animationFrame = void 0, this._rowStart === void 0 || this._rowEnd === void 0 || this._rowCount === void 0) {
        this._runRefreshCallbacks();
        return;
      }
      let t2 = Math.max(this._rowStart, 0), e = Math.min(this._rowEnd, this._rowCount - 1);
      this._rowStart = void 0, this._rowEnd = void 0, this._renderCallback(t2, e), this._runRefreshCallbacks();
    }
    _runRefreshCallbacks() {
      for (let t2 of this._refreshCallbacks) t2(0);
      this._refreshCallbacks = [];
    }
  };
  var tn = {};
  Ll(tn, { getSafariVersion: () => Ha, isChromeOS: () => Ts, isFirefox: () => Ss, isIpad: () => Wa, isIphone: () => Ua, isLegacyEdge: () => Fa, isLinux: () => Bi, isMac: () => Zt, isNode: () => Mi, isSafari: () => Zo, isWindows: () => Es });
  var Mi = typeof process < "u" && "title" in process;
  var Pi = Mi ? "node" : navigator.userAgent;
  var Oi = Mi ? "node" : navigator.platform;
  var Ss = Pi.includes("Firefox");
  var Fa = Pi.includes("Edge");
  var Zo = /^((?!chrome|android).)*safari/i.test(Pi);
  function Ha() {
    if (!Zo) return 0;
    let s15 = Pi.match(/Version\/(\d+)/);
    return s15 === null || s15.length < 2 ? 0 : parseInt(s15[1]);
  }
  var Zt = ["Macintosh", "MacIntel", "MacPPC", "Mac68K"].includes(Oi);
  var Wa = Oi === "iPad";
  var Ua = Oi === "iPhone";
  var Es = ["Windows", "Win16", "Win32", "WinCE"].includes(Oi);
  var Bi = Oi.indexOf("Linux") >= 0;
  var Ts = /\bCrOS\b/.test(Pi);
  var rn = class {
    constructor() {
      this._tasks = [];
      this._i = 0;
    }
    enqueue(t2) {
      this._tasks.push(t2), this._start();
    }
    flush() {
      for (; this._i < this._tasks.length; ) this._tasks[this._i]() || this._i++;
      this.clear();
    }
    clear() {
      this._idleCallback && (this._cancelCallback(this._idleCallback), this._idleCallback = void 0), this._i = 0, this._tasks.length = 0;
    }
    _start() {
      this._idleCallback || (this._idleCallback = this._requestCallback(this._process.bind(this)));
    }
    _process(t2) {
      this._idleCallback = void 0;
      let e = 0, i = 0, r = t2.timeRemaining(), n = 0;
      for (; this._i < this._tasks.length; ) {
        if (e = performance.now(), this._tasks[this._i]() || this._i++, e = Math.max(1, performance.now() - e), i = Math.max(e, i), n = t2.timeRemaining(), i * 1.5 > n) {
          r - e < -20 && console.warn(`task queue exceeded allotted deadline by ${Math.abs(Math.round(r - e))}ms`), this._start();
          return;
        }
        r = n;
      }
      this.clear();
    }
  };
  var Is = class extends rn {
    _requestCallback(t2) {
      return setTimeout(() => t2(this._createDeadline(16)));
    }
    _cancelCallback(t2) {
      clearTimeout(t2);
    }
    _createDeadline(t2) {
      let e = performance.now() + t2;
      return { timeRemaining: () => Math.max(0, e - performance.now()) };
    }
  };
  var ys = class extends rn {
    _requestCallback(t2) {
      return requestIdleCallback(t2);
    }
    _cancelCallback(t2) {
      cancelIdleCallback(t2);
    }
  };
  var Jt = !Mi && "requestIdleCallback" in window ? ys : Is;
  var nn = class {
    constructor() {
      this._queue = new Jt();
    }
    set(t2) {
      this._queue.clear(), this._queue.enqueue(t2);
    }
    flush() {
      this._queue.flush();
    }
  };
  var Qt = class extends D2 {
    constructor(e, i, r, n, o, l, a, u, h2) {
      super();
      this._rowCount = e;
      this._optionsService = r;
      this._charSizeService = n;
      this._coreService = o;
      this._coreBrowserService = u;
      this._renderer = this._register(new ye());
      this._pausedResizeTask = new nn();
      this._observerDisposable = this._register(new ye());
      this._isPaused = false;
      this._needsFullRefresh = false;
      this._isNextRenderRedrawOnly = true;
      this._needsSelectionRefresh = false;
      this._canvasWidth = 0;
      this._canvasHeight = 0;
      this._selectionState = { start: void 0, end: void 0, columnSelectMode: false };
      this._onDimensionsChange = this._register(new v2());
      this.onDimensionsChange = this._onDimensionsChange.event;
      this._onRenderedViewportChange = this._register(new v2());
      this.onRenderedViewportChange = this._onRenderedViewportChange.event;
      this._onRender = this._register(new v2());
      this.onRender = this._onRender.event;
      this._onRefreshRequest = this._register(new v2());
      this.onRefreshRequest = this._onRefreshRequest.event;
      this._renderDebouncer = new en((c, d) => this._renderRows(c, d), this._coreBrowserService), this._register(this._renderDebouncer), this._syncOutputHandler = new xs(this._coreBrowserService, this._coreService, () => this._fullRefresh()), this._register(C(() => this._syncOutputHandler.dispose())), this._register(this._coreBrowserService.onDprChange(() => this.handleDevicePixelRatioChange())), this._register(a.onResize(() => this._fullRefresh())), this._register(a.buffers.onBufferActivate(() => this._renderer.value?.clear())), this._register(this._optionsService.onOptionChange(() => this._handleOptionsChanged())), this._register(this._charSizeService.onCharSizeChange(() => this.handleCharSizeChanged())), this._register(l.onDecorationRegistered(() => this._fullRefresh())), this._register(l.onDecorationRemoved(() => this._fullRefresh())), this._register(this._optionsService.onMultipleOptionChange(["customGlyphs", "drawBoldTextInBrightColors", "letterSpacing", "lineHeight", "fontFamily", "fontSize", "fontWeight", "fontWeightBold", "minimumContrastRatio", "rescaleOverlappingGlyphs"], () => {
        this.clear(), this.handleResize(a.cols, a.rows), this._fullRefresh();
      })), this._register(this._optionsService.onMultipleOptionChange(["cursorBlink", "cursorStyle"], () => this.refreshRows(a.buffer.y, a.buffer.y, true))), this._register(h2.onChangeColors(() => this._fullRefresh())), this._registerIntersectionObserver(this._coreBrowserService.window, i), this._register(this._coreBrowserService.onWindowChange((c) => this._registerIntersectionObserver(c, i)));
    }
    get dimensions() {
      return this._renderer.value.dimensions;
    }
    _registerIntersectionObserver(e, i) {
      if ("IntersectionObserver" in e) {
        let r = new e.IntersectionObserver((n) => this._handleIntersectionChange(n[n.length - 1]), { threshold: 0 });
        r.observe(i), this._observerDisposable.value = C(() => r.disconnect());
      }
    }
    _handleIntersectionChange(e) {
      this._isPaused = e.isIntersecting === void 0 ? e.intersectionRatio === 0 : !e.isIntersecting, !this._isPaused && !this._charSizeService.hasValidSize && this._charSizeService.measure(), !this._isPaused && this._needsFullRefresh && (this._pausedResizeTask.flush(), this.refreshRows(0, this._rowCount - 1), this._needsFullRefresh = false);
    }
    refreshRows(e, i, r = false) {
      if (this._isPaused) {
        this._needsFullRefresh = true;
        return;
      }
      if (this._coreService.decPrivateModes.synchronizedOutput) {
        this._syncOutputHandler.bufferRows(e, i);
        return;
      }
      let n = this._syncOutputHandler.flush();
      n && (e = Math.min(e, n.start), i = Math.max(i, n.end)), r || (this._isNextRenderRedrawOnly = false), this._renderDebouncer.refresh(e, i, this._rowCount);
    }
    _renderRows(e, i) {
      if (this._renderer.value) {
        if (this._coreService.decPrivateModes.synchronizedOutput) {
          this._syncOutputHandler.bufferRows(e, i);
          return;
        }
        e = Math.min(e, this._rowCount - 1), i = Math.min(i, this._rowCount - 1), this._renderer.value.renderRows(e, i), this._needsSelectionRefresh && (this._renderer.value.handleSelectionChanged(this._selectionState.start, this._selectionState.end, this._selectionState.columnSelectMode), this._needsSelectionRefresh = false), this._isNextRenderRedrawOnly || this._onRenderedViewportChange.fire({ start: e, end: i }), this._onRender.fire({ start: e, end: i }), this._isNextRenderRedrawOnly = true;
      }
    }
    resize(e, i) {
      this._rowCount = i, this._fireOnCanvasResize();
    }
    _handleOptionsChanged() {
      this._renderer.value && (this.refreshRows(0, this._rowCount - 1), this._fireOnCanvasResize());
    }
    _fireOnCanvasResize() {
      this._renderer.value && (this._renderer.value.dimensions.css.canvas.width === this._canvasWidth && this._renderer.value.dimensions.css.canvas.height === this._canvasHeight || this._onDimensionsChange.fire(this._renderer.value.dimensions));
    }
    hasRenderer() {
      return !!this._renderer.value;
    }
    setRenderer(e) {
      this._renderer.value = e, this._renderer.value && (this._renderer.value.onRequestRedraw((i) => this.refreshRows(i.start, i.end, true)), this._needsSelectionRefresh = true, this._fullRefresh());
    }
    addRefreshCallback(e) {
      return this._renderDebouncer.addRefreshCallback(e);
    }
    _fullRefresh() {
      this._isPaused ? this._needsFullRefresh = true : this.refreshRows(0, this._rowCount - 1);
    }
    clearTextureAtlas() {
      this._renderer.value && (this._renderer.value.clearTextureAtlas?.(), this._fullRefresh());
    }
    handleDevicePixelRatioChange() {
      this._charSizeService.measure(), this._renderer.value && (this._renderer.value.handleDevicePixelRatioChange(), this.refreshRows(0, this._rowCount - 1));
    }
    handleResize(e, i) {
      this._renderer.value && (this._isPaused ? this._pausedResizeTask.set(() => this._renderer.value?.handleResize(e, i)) : this._renderer.value.handleResize(e, i), this._fullRefresh());
    }
    handleCharSizeChanged() {
      this._renderer.value?.handleCharSizeChanged();
    }
    handleBlur() {
      this._renderer.value?.handleBlur();
    }
    handleFocus() {
      this._renderer.value?.handleFocus();
    }
    handleSelectionChanged(e, i, r) {
      this._selectionState.start = e, this._selectionState.end = i, this._selectionState.columnSelectMode = r, this._renderer.value?.handleSelectionChanged(e, i, r);
    }
    handleCursorMove() {
      this._renderer.value?.handleCursorMove();
    }
    clear() {
      this._renderer.value?.clear();
    }
  };
  Qt = M2([S2(2, H), S2(3, nt), S2(4, ge), S2(5, Be), S2(6, F2), S2(7, ae), S2(8, Re)], Qt);
  var xs = class {
    constructor(t2, e, i) {
      this._coreBrowserService = t2;
      this._coreService = e;
      this._onTimeout = i;
      this._start = 0;
      this._end = 0;
      this._isBuffering = false;
    }
    bufferRows(t2, e) {
      this._isBuffering ? (this._start = Math.min(this._start, t2), this._end = Math.max(this._end, e)) : (this._start = t2, this._end = e, this._isBuffering = true), this._timeout === void 0 && (this._timeout = this._coreBrowserService.window.setTimeout(() => {
        this._timeout = void 0, this._coreService.decPrivateModes.synchronizedOutput = false, this._onTimeout();
      }, 1e3));
    }
    flush() {
      if (this._timeout !== void 0 && (this._coreBrowserService.window.clearTimeout(this._timeout), this._timeout = void 0), !this._isBuffering) return;
      let t2 = { start: this._start, end: this._end };
      return this._isBuffering = false, t2;
    }
    dispose() {
      this._timeout !== void 0 && (this._coreBrowserService.window.clearTimeout(this._timeout), this._timeout = void 0);
    }
  };
  function Jo(s15, t2, e, i) {
    let r = e.buffer.x, n = e.buffer.y;
    if (!e.buffer.hasScrollback) return Ga(r, n, s15, t2, e, i) + sn(n, t2, e, i) + $a(r, n, s15, t2, e, i);
    let o;
    if (n === t2) return o = r > s15 ? "D" : "C", Fi(Math.abs(r - s15), Ni(o, i));
    o = n > t2 ? "D" : "C";
    let l = Math.abs(n - t2), a = za(n > t2 ? s15 : r, e) + (l - 1) * e.cols + 1 + Ka(n > t2 ? r : s15, e);
    return Fi(a, Ni(o, i));
  }
  function Ka(s15, t2) {
    return s15 - 1;
  }
  function za(s15, t2) {
    return t2.cols - s15;
  }
  function Ga(s15, t2, e, i, r, n) {
    return sn(t2, i, r, n).length === 0 ? "" : Fi(el(s15, t2, s15, t2 - gt(t2, r), false, r).length, Ni("D", n));
  }
  function sn(s15, t2, e, i) {
    let r = s15 - gt(s15, e), n = t2 - gt(t2, e), o = Math.abs(r - n) - Va(s15, t2, e);
    return Fi(o, Ni(Qo(s15, t2), i));
  }
  function $a(s15, t2, e, i, r, n) {
    let o;
    sn(t2, i, r, n).length > 0 ? o = i - gt(i, r) : o = t2;
    let l = i, a = qa(s15, t2, e, i, r, n);
    return Fi(el(s15, o, e, l, a === "C", r).length, Ni(a, n));
  }
  function Va(s15, t2, e) {
    let i = 0, r = s15 - gt(s15, e), n = t2 - gt(t2, e);
    for (let o = 0; o < Math.abs(r - n); o++) {
      let l = Qo(s15, t2) === "A" ? -1 : 1;
      e.buffer.lines.get(r + l * o)?.isWrapped && i++;
    }
    return i;
  }
  function gt(s15, t2) {
    let e = 0, i = t2.buffer.lines.get(s15), r = i?.isWrapped;
    for (; r && s15 >= 0 && s15 < t2.rows; ) e++, i = t2.buffer.lines.get(--s15), r = i?.isWrapped;
    return e;
  }
  function qa(s15, t2, e, i, r, n) {
    let o;
    return sn(e, i, r, n).length > 0 ? o = i - gt(i, r) : o = t2, s15 < e && o <= i || s15 >= e && o < i ? "C" : "D";
  }
  function Qo(s15, t2) {
    return s15 > t2 ? "A" : "B";
  }
  function el(s15, t2, e, i, r, n) {
    let o = s15, l = t2, a = "";
    for (; (o !== e || l !== i) && l >= 0 && l < n.buffer.lines.length; ) o += r ? 1 : -1, r && o > n.cols - 1 ? (a += n.buffer.translateBufferLineToString(l, false, s15, o), o = 0, s15 = 0, l++) : !r && o < 0 && (a += n.buffer.translateBufferLineToString(l, false, 0, s15 + 1), o = n.cols - 1, s15 = o, l--);
    return a + n.buffer.translateBufferLineToString(l, false, s15, o);
  }
  function Ni(s15, t2) {
    let e = t2 ? "O" : "[";
    return b2.ESC + e + s15;
  }
  function Fi(s15, t2) {
    s15 = Math.floor(s15);
    let e = "";
    for (let i = 0; i < s15; i++) e += t2;
    return e;
  }
  var on = class {
    constructor(t2) {
      this._bufferService = t2;
      this.isSelectAllActive = false;
      this.selectionStartLength = 0;
    }
    clearSelection() {
      this.selectionStart = void 0, this.selectionEnd = void 0, this.isSelectAllActive = false, this.selectionStartLength = 0;
    }
    get finalSelectionStart() {
      return this.isSelectAllActive ? [0, 0] : !this.selectionEnd || !this.selectionStart ? this.selectionStart : this.areSelectionValuesReversed() ? this.selectionEnd : this.selectionStart;
    }
    get finalSelectionEnd() {
      if (this.isSelectAllActive) return [this._bufferService.cols, this._bufferService.buffer.ybase + this._bufferService.rows - 1];
      if (this.selectionStart) {
        if (!this.selectionEnd || this.areSelectionValuesReversed()) {
          let t2 = this.selectionStart[0] + this.selectionStartLength;
          return t2 > this._bufferService.cols ? t2 % this._bufferService.cols === 0 ? [this._bufferService.cols, this.selectionStart[1] + Math.floor(t2 / this._bufferService.cols) - 1] : [t2 % this._bufferService.cols, this.selectionStart[1] + Math.floor(t2 / this._bufferService.cols)] : [t2, this.selectionStart[1]];
        }
        if (this.selectionStartLength && this.selectionEnd[1] === this.selectionStart[1]) {
          let t2 = this.selectionStart[0] + this.selectionStartLength;
          return t2 > this._bufferService.cols ? [t2 % this._bufferService.cols, this.selectionStart[1] + Math.floor(t2 / this._bufferService.cols)] : [Math.max(t2, this.selectionEnd[0]), this.selectionEnd[1]];
        }
        return this.selectionEnd;
      }
    }
    areSelectionValuesReversed() {
      let t2 = this.selectionStart, e = this.selectionEnd;
      return !t2 || !e ? false : t2[1] > e[1] || t2[1] === e[1] && t2[0] > e[0];
    }
    handleTrim(t2) {
      return this.selectionStart && (this.selectionStart[1] -= t2), this.selectionEnd && (this.selectionEnd[1] -= t2), this.selectionEnd && this.selectionEnd[1] < 0 ? (this.clearSelection(), true) : (this.selectionStart && this.selectionStart[1] < 0 && (this.selectionStart[1] = 0), false);
    }
  };
  function ws(s15, t2) {
    if (s15.start.y > s15.end.y) throw new Error(`Buffer range end (${s15.end.x}, ${s15.end.y}) cannot be before start (${s15.start.x}, ${s15.start.y})`);
    return t2 * (s15.end.y - s15.start.y) + (s15.end.x - s15.start.x + 1);
  }
  var Ds = 50;
  var Ya = 15;
  var ja = 50;
  var Xa = 500;
  var Za = "\xA0";
  var Ja = new RegExp(Za, "g");
  var ei = class extends D2 {
    constructor(e, i, r, n, o, l, a, u, h2) {
      super();
      this._element = e;
      this._screenElement = i;
      this._linkifier = r;
      this._bufferService = n;
      this._coreService = o;
      this._mouseService = l;
      this._optionsService = a;
      this._renderService = u;
      this._coreBrowserService = h2;
      this._dragScrollAmount = 0;
      this._enabled = true;
      this._workCell = new q();
      this._mouseDownTimeStamp = 0;
      this._oldHasSelection = false;
      this._oldSelectionStart = void 0;
      this._oldSelectionEnd = void 0;
      this._onLinuxMouseSelection = this._register(new v2());
      this.onLinuxMouseSelection = this._onLinuxMouseSelection.event;
      this._onRedrawRequest = this._register(new v2());
      this.onRequestRedraw = this._onRedrawRequest.event;
      this._onSelectionChange = this._register(new v2());
      this.onSelectionChange = this._onSelectionChange.event;
      this._onRequestScrollLines = this._register(new v2());
      this.onRequestScrollLines = this._onRequestScrollLines.event;
      this._mouseMoveListener = (c) => this._handleMouseMove(c), this._mouseUpListener = (c) => this._handleMouseUp(c), this._coreService.onUserInput(() => {
        this.hasSelection && this.clearSelection();
      }), this._trimListener = this._bufferService.buffer.lines.onTrim((c) => this._handleTrim(c)), this._register(this._bufferService.buffers.onBufferActivate((c) => this._handleBufferActivate(c))), this.enable(), this._model = new on(this._bufferService), this._activeSelectionMode = 0, this._register(C(() => {
        this._removeMouseDownListeners();
      })), this._register(this._bufferService.onResize((c) => {
        c.rowsChanged && this.clearSelection();
      }));
    }
    reset() {
      this.clearSelection();
    }
    disable() {
      this.clearSelection(), this._enabled = false;
    }
    enable() {
      this._enabled = true;
    }
    get selectionStart() {
      return this._model.finalSelectionStart;
    }
    get selectionEnd() {
      return this._model.finalSelectionEnd;
    }
    get hasSelection() {
      let e = this._model.finalSelectionStart, i = this._model.finalSelectionEnd;
      return !e || !i ? false : e[0] !== i[0] || e[1] !== i[1];
    }
    get selectionText() {
      let e = this._model.finalSelectionStart, i = this._model.finalSelectionEnd;
      if (!e || !i) return "";
      let r = this._bufferService.buffer, n = [];
      if (this._activeSelectionMode === 3) {
        if (e[0] === i[0]) return "";
        let l = e[0] < i[0] ? e[0] : i[0], a = e[0] < i[0] ? i[0] : e[0];
        for (let u = e[1]; u <= i[1]; u++) {
          let h2 = r.translateBufferLineToString(u, true, l, a);
          n.push(h2);
        }
      } else {
        let l = e[1] === i[1] ? i[0] : void 0;
        n.push(r.translateBufferLineToString(e[1], true, e[0], l));
        for (let a = e[1] + 1; a <= i[1] - 1; a++) {
          let u = r.lines.get(a), h2 = r.translateBufferLineToString(a, true);
          u?.isWrapped ? n[n.length - 1] += h2 : n.push(h2);
        }
        if (e[1] !== i[1]) {
          let a = r.lines.get(i[1]), u = r.translateBufferLineToString(i[1], true, 0, i[0]);
          a && a.isWrapped ? n[n.length - 1] += u : n.push(u);
        }
      }
      return n.map((l) => l.replace(Ja, " ")).join(Es ? `\r
` : `
`);
    }
    clearSelection() {
      this._model.clearSelection(), this._removeMouseDownListeners(), this.refresh(), this._onSelectionChange.fire();
    }
    refresh(e) {
      this._refreshAnimationFrame || (this._refreshAnimationFrame = this._coreBrowserService.window.requestAnimationFrame(() => this._refresh())), Bi && e && this.selectionText.length && this._onLinuxMouseSelection.fire(this.selectionText);
    }
    _refresh() {
      this._refreshAnimationFrame = void 0, this._onRedrawRequest.fire({ start: this._model.finalSelectionStart, end: this._model.finalSelectionEnd, columnSelectMode: this._activeSelectionMode === 3 });
    }
    _isClickInSelection(e) {
      let i = this._getMouseBufferCoords(e), r = this._model.finalSelectionStart, n = this._model.finalSelectionEnd;
      return !r || !n || !i ? false : this._areCoordsInSelection(i, r, n);
    }
    isCellInSelection(e, i) {
      let r = this._model.finalSelectionStart, n = this._model.finalSelectionEnd;
      return !r || !n ? false : this._areCoordsInSelection([e, i], r, n);
    }
    _areCoordsInSelection(e, i, r) {
      return e[1] > i[1] && e[1] < r[1] || i[1] === r[1] && e[1] === i[1] && e[0] >= i[0] && e[0] < r[0] || i[1] < r[1] && e[1] === r[1] && e[0] < r[0] || i[1] < r[1] && e[1] === i[1] && e[0] >= i[0];
    }
    _selectWordAtCursor(e, i) {
      let r = this._linkifier.currentLink?.link?.range;
      if (r) return this._model.selectionStart = [r.start.x - 1, r.start.y - 1], this._model.selectionStartLength = ws(r, this._bufferService.cols), this._model.selectionEnd = void 0, true;
      let n = this._getMouseBufferCoords(e);
      return n ? (this._selectWordAt(n, i), this._model.selectionEnd = void 0, true) : false;
    }
    selectAll() {
      this._model.isSelectAllActive = true, this.refresh(), this._onSelectionChange.fire();
    }
    selectLines(e, i) {
      this._model.clearSelection(), e = Math.max(e, 0), i = Math.min(i, this._bufferService.buffer.lines.length - 1), this._model.selectionStart = [0, e], this._model.selectionEnd = [this._bufferService.cols, i], this.refresh(), this._onSelectionChange.fire();
    }
    _handleTrim(e) {
      this._model.handleTrim(e) && this.refresh();
    }
    _getMouseBufferCoords(e) {
      let i = this._mouseService.getCoords(e, this._screenElement, this._bufferService.cols, this._bufferService.rows, true);
      if (i) return i[0]--, i[1]--, i[1] += this._bufferService.buffer.ydisp, i;
    }
    _getMouseEventScrollAmount(e) {
      let i = Ci(this._coreBrowserService.window, e, this._screenElement)[1], r = this._renderService.dimensions.css.canvas.height;
      return i >= 0 && i <= r ? 0 : (i > r && (i -= r), i = Math.min(Math.max(i, -Ds), Ds), i /= Ds, i / Math.abs(i) + Math.round(i * (Ya - 1)));
    }
    shouldForceSelection(e) {
      return Zt ? e.altKey && this._optionsService.rawOptions.macOptionClickForcesSelection : e.shiftKey;
    }
    handleMouseDown(e) {
      if (this._mouseDownTimeStamp = e.timeStamp, !(e.button === 2 && this.hasSelection) && e.button === 0) {
        if (!this._enabled) {
          if (!this.shouldForceSelection(e)) return;
          e.stopPropagation();
        }
        e.preventDefault(), this._dragScrollAmount = 0, this._enabled && e.shiftKey ? this._handleIncrementalClick(e) : e.detail === 1 ? this._handleSingleClick(e) : e.detail === 2 ? this._handleDoubleClick(e) : e.detail === 3 && this._handleTripleClick(e), this._addMouseDownListeners(), this.refresh(true);
      }
    }
    _addMouseDownListeners() {
      this._screenElement.ownerDocument && (this._screenElement.ownerDocument.addEventListener("mousemove", this._mouseMoveListener), this._screenElement.ownerDocument.addEventListener("mouseup", this._mouseUpListener)), this._dragScrollIntervalTimer = this._coreBrowserService.window.setInterval(() => this._dragScroll(), ja);
    }
    _removeMouseDownListeners() {
      this._screenElement.ownerDocument && (this._screenElement.ownerDocument.removeEventListener("mousemove", this._mouseMoveListener), this._screenElement.ownerDocument.removeEventListener("mouseup", this._mouseUpListener)), this._coreBrowserService.window.clearInterval(this._dragScrollIntervalTimer), this._dragScrollIntervalTimer = void 0;
    }
    _handleIncrementalClick(e) {
      this._model.selectionStart && (this._model.selectionEnd = this._getMouseBufferCoords(e));
    }
    _handleSingleClick(e) {
      if (this._model.selectionStartLength = 0, this._model.isSelectAllActive = false, this._activeSelectionMode = this.shouldColumnSelect(e) ? 3 : 0, this._model.selectionStart = this._getMouseBufferCoords(e), !this._model.selectionStart) return;
      this._model.selectionEnd = void 0;
      let i = this._bufferService.buffer.lines.get(this._model.selectionStart[1]);
      i && i.length !== this._model.selectionStart[0] && i.hasWidth(this._model.selectionStart[0]) === 0 && this._model.selectionStart[0]++;
    }
    _handleDoubleClick(e) {
      this._selectWordAtCursor(e, true) && (this._activeSelectionMode = 1);
    }
    _handleTripleClick(e) {
      let i = this._getMouseBufferCoords(e);
      i && (this._activeSelectionMode = 2, this._selectLineAt(i[1]));
    }
    shouldColumnSelect(e) {
      return e.altKey && !(Zt && this._optionsService.rawOptions.macOptionClickForcesSelection);
    }
    _handleMouseMove(e) {
      if (e.stopImmediatePropagation(), !this._model.selectionStart) return;
      let i = this._model.selectionEnd ? [this._model.selectionEnd[0], this._model.selectionEnd[1]] : null;
      if (this._model.selectionEnd = this._getMouseBufferCoords(e), !this._model.selectionEnd) {
        this.refresh(true);
        return;
      }
      this._activeSelectionMode === 2 ? this._model.selectionEnd[1] < this._model.selectionStart[1] ? this._model.selectionEnd[0] = 0 : this._model.selectionEnd[0] = this._bufferService.cols : this._activeSelectionMode === 1 && this._selectToWordAt(this._model.selectionEnd), this._dragScrollAmount = this._getMouseEventScrollAmount(e), this._activeSelectionMode !== 3 && (this._dragScrollAmount > 0 ? this._model.selectionEnd[0] = this._bufferService.cols : this._dragScrollAmount < 0 && (this._model.selectionEnd[0] = 0));
      let r = this._bufferService.buffer;
      if (this._model.selectionEnd[1] < r.lines.length) {
        let n = r.lines.get(this._model.selectionEnd[1]);
        n && n.hasWidth(this._model.selectionEnd[0]) === 0 && this._model.selectionEnd[0] < this._bufferService.cols && this._model.selectionEnd[0]++;
      }
      (!i || i[0] !== this._model.selectionEnd[0] || i[1] !== this._model.selectionEnd[1]) && this.refresh(true);
    }
    _dragScroll() {
      if (!(!this._model.selectionEnd || !this._model.selectionStart) && this._dragScrollAmount) {
        this._onRequestScrollLines.fire({ amount: this._dragScrollAmount, suppressScrollEvent: false });
        let e = this._bufferService.buffer;
        this._dragScrollAmount > 0 ? (this._activeSelectionMode !== 3 && (this._model.selectionEnd[0] = this._bufferService.cols), this._model.selectionEnd[1] = Math.min(e.ydisp + this._bufferService.rows, e.lines.length - 1)) : (this._activeSelectionMode !== 3 && (this._model.selectionEnd[0] = 0), this._model.selectionEnd[1] = e.ydisp), this.refresh();
      }
    }
    _handleMouseUp(e) {
      let i = e.timeStamp - this._mouseDownTimeStamp;
      if (this._removeMouseDownListeners(), this.selectionText.length <= 1 && i < Xa && e.altKey && this._optionsService.rawOptions.altClickMovesCursor) {
        if (this._bufferService.buffer.ybase === this._bufferService.buffer.ydisp) {
          let r = this._mouseService.getCoords(e, this._element, this._bufferService.cols, this._bufferService.rows, false);
          if (r && r[0] !== void 0 && r[1] !== void 0) {
            let n = Jo(r[0] - 1, r[1] - 1, this._bufferService, this._coreService.decPrivateModes.applicationCursorKeys);
            this._coreService.triggerDataEvent(n, true);
          }
        }
      } else this._fireEventIfSelectionChanged();
    }
    _fireEventIfSelectionChanged() {
      let e = this._model.finalSelectionStart, i = this._model.finalSelectionEnd, r = !!e && !!i && (e[0] !== i[0] || e[1] !== i[1]);
      if (!r) {
        this._oldHasSelection && this._fireOnSelectionChange(e, i, r);
        return;
      }
      !e || !i || (!this._oldSelectionStart || !this._oldSelectionEnd || e[0] !== this._oldSelectionStart[0] || e[1] !== this._oldSelectionStart[1] || i[0] !== this._oldSelectionEnd[0] || i[1] !== this._oldSelectionEnd[1]) && this._fireOnSelectionChange(e, i, r);
    }
    _fireOnSelectionChange(e, i, r) {
      this._oldSelectionStart = e, this._oldSelectionEnd = i, this._oldHasSelection = r, this._onSelectionChange.fire();
    }
    _handleBufferActivate(e) {
      this.clearSelection(), this._trimListener.dispose(), this._trimListener = e.activeBuffer.lines.onTrim((i) => this._handleTrim(i));
    }
    _convertViewportColToCharacterIndex(e, i) {
      let r = i;
      for (let n = 0; i >= n; n++) {
        let o = e.loadCell(n, this._workCell).getChars().length;
        this._workCell.getWidth() === 0 ? r-- : o > 1 && i !== n && (r += o - 1);
      }
      return r;
    }
    setSelection(e, i, r) {
      this._model.clearSelection(), this._removeMouseDownListeners(), this._model.selectionStart = [e, i], this._model.selectionStartLength = r, this.refresh(), this._fireEventIfSelectionChanged();
    }
    rightClickSelect(e) {
      this._isClickInSelection(e) || (this._selectWordAtCursor(e, false) && this.refresh(true), this._fireEventIfSelectionChanged());
    }
    _getWordAt(e, i, r = true, n = true) {
      if (e[0] >= this._bufferService.cols) return;
      let o = this._bufferService.buffer, l = o.lines.get(e[1]);
      if (!l) return;
      let a = o.translateBufferLineToString(e[1], false), u = this._convertViewportColToCharacterIndex(l, e[0]), h2 = u, c = e[0] - u, d = 0, _2 = 0, p2 = 0, m2 = 0;
      if (a.charAt(u) === " ") {
        for (; u > 0 && a.charAt(u - 1) === " "; ) u--;
        for (; h2 < a.length && a.charAt(h2 + 1) === " "; ) h2++;
      } else {
        let R = e[0], O2 = e[0];
        l.getWidth(R) === 0 && (d++, R--), l.getWidth(O2) === 2 && (_2++, O2++);
        let I2 = l.getString(O2).length;
        for (I2 > 1 && (m2 += I2 - 1, h2 += I2 - 1); R > 0 && u > 0 && !this._isCharWordSeparator(l.loadCell(R - 1, this._workCell)); ) {
          l.loadCell(R - 1, this._workCell);
          let k2 = this._workCell.getChars().length;
          this._workCell.getWidth() === 0 ? (d++, R--) : k2 > 1 && (p2 += k2 - 1, u -= k2 - 1), u--, R--;
        }
        for (; O2 < l.length && h2 + 1 < a.length && !this._isCharWordSeparator(l.loadCell(O2 + 1, this._workCell)); ) {
          l.loadCell(O2 + 1, this._workCell);
          let k2 = this._workCell.getChars().length;
          this._workCell.getWidth() === 2 ? (_2++, O2++) : k2 > 1 && (m2 += k2 - 1, h2 += k2 - 1), h2++, O2++;
        }
      }
      h2++;
      let f = u + c - d + p2, A2 = Math.min(this._bufferService.cols, h2 - u + d + _2 - p2 - m2);
      if (!(!i && a.slice(u, h2).trim() === "")) {
        if (r && f === 0 && l.getCodePoint(0) !== 32) {
          let R = o.lines.get(e[1] - 1);
          if (R && l.isWrapped && R.getCodePoint(this._bufferService.cols - 1) !== 32) {
            let O2 = this._getWordAt([this._bufferService.cols - 1, e[1] - 1], false, true, false);
            if (O2) {
              let I2 = this._bufferService.cols - O2.start;
              f -= I2, A2 += I2;
            }
          }
        }
        if (n && f + A2 === this._bufferService.cols && l.getCodePoint(this._bufferService.cols - 1) !== 32) {
          let R = o.lines.get(e[1] + 1);
          if (R?.isWrapped && R.getCodePoint(0) !== 32) {
            let O2 = this._getWordAt([0, e[1] + 1], false, false, true);
            O2 && (A2 += O2.length);
          }
        }
        return { start: f, length: A2 };
      }
    }
    _selectWordAt(e, i) {
      let r = this._getWordAt(e, i);
      if (r) {
        for (; r.start < 0; ) r.start += this._bufferService.cols, e[1]--;
        this._model.selectionStart = [r.start, e[1]], this._model.selectionStartLength = r.length;
      }
    }
    _selectToWordAt(e) {
      let i = this._getWordAt(e, true);
      if (i) {
        let r = e[1];
        for (; i.start < 0; ) i.start += this._bufferService.cols, r--;
        if (!this._model.areSelectionValuesReversed()) for (; i.start + i.length > this._bufferService.cols; ) i.length -= this._bufferService.cols, r++;
        this._model.selectionEnd = [this._model.areSelectionValuesReversed() ? i.start : i.start + i.length, r];
      }
    }
    _isCharWordSeparator(e) {
      return e.getWidth() === 0 ? false : this._optionsService.rawOptions.wordSeparator.indexOf(e.getChars()) >= 0;
    }
    _selectLineAt(e) {
      let i = this._bufferService.buffer.getWrappedRangeForLine(e), r = { start: { x: 0, y: i.first }, end: { x: this._bufferService.cols - 1, y: i.last } };
      this._model.selectionStart = [0, i.first], this._model.selectionEnd = void 0, this._model.selectionStartLength = ws(r, this._bufferService.cols);
    }
  };
  ei = M2([S2(3, F2), S2(4, ge), S2(5, Dt), S2(6, H), S2(7, ce), S2(8, ae)], ei);
  var Hi = class {
    constructor() {
      this._data = {};
    }
    set(t2, e, i) {
      this._data[t2] || (this._data[t2] = {}), this._data[t2][e] = i;
    }
    get(t2, e) {
      return this._data[t2] ? this._data[t2][e] : void 0;
    }
    clear() {
      this._data = {};
    }
  };
  var Wi = class {
    constructor() {
      this._color = new Hi();
      this._css = new Hi();
    }
    setCss(t2, e, i) {
      this._css.set(t2, e, i);
    }
    getCss(t2, e) {
      return this._css.get(t2, e);
    }
    setColor(t2, e, i) {
      this._color.set(t2, e, i);
    }
    getColor(t2, e) {
      return this._color.get(t2, e);
    }
    clear() {
      this._color.clear(), this._css.clear();
    }
  };
  var re = Object.freeze((() => {
    let s15 = [z2.toColor("#2e3436"), z2.toColor("#cc0000"), z2.toColor("#4e9a06"), z2.toColor("#c4a000"), z2.toColor("#3465a4"), z2.toColor("#75507b"), z2.toColor("#06989a"), z2.toColor("#d3d7cf"), z2.toColor("#555753"), z2.toColor("#ef2929"), z2.toColor("#8ae234"), z2.toColor("#fce94f"), z2.toColor("#729fcf"), z2.toColor("#ad7fa8"), z2.toColor("#34e2e2"), z2.toColor("#eeeeec")], t2 = [0, 95, 135, 175, 215, 255];
    for (let e = 0; e < 216; e++) {
      let i = t2[e / 36 % 6 | 0], r = t2[e / 6 % 6 | 0], n = t2[e % 6];
      s15.push({ css: j.toCss(i, r, n), rgba: j.toRgba(i, r, n) });
    }
    for (let e = 0; e < 24; e++) {
      let i = 8 + e * 10;
      s15.push({ css: j.toCss(i, i, i), rgba: j.toRgba(i, i, i) });
    }
    return s15;
  })());
  var St = z2.toColor("#ffffff");
  var Ki = z2.toColor("#000000");
  var tl = z2.toColor("#ffffff");
  var il = Ki;
  var Ui = { css: "rgba(255, 255, 255, 0.3)", rgba: 4294967117 };
  var Qa = St;
  var ti = class extends D2 {
    constructor(e) {
      super();
      this._optionsService = e;
      this._contrastCache = new Wi();
      this._halfContrastCache = new Wi();
      this._onChangeColors = this._register(new v2());
      this.onChangeColors = this._onChangeColors.event;
      this._colors = { foreground: St, background: Ki, cursor: tl, cursorAccent: il, selectionForeground: void 0, selectionBackgroundTransparent: Ui, selectionBackgroundOpaque: U.blend(Ki, Ui), selectionInactiveBackgroundTransparent: Ui, selectionInactiveBackgroundOpaque: U.blend(Ki, Ui), scrollbarSliderBackground: U.opacity(St, 0.2), scrollbarSliderHoverBackground: U.opacity(St, 0.4), scrollbarSliderActiveBackground: U.opacity(St, 0.5), overviewRulerBorder: St, ansi: re.slice(), contrastCache: this._contrastCache, halfContrastCache: this._halfContrastCache }, this._updateRestoreColors(), this._setTheme(this._optionsService.rawOptions.theme), this._register(this._optionsService.onSpecificOptionChange("minimumContrastRatio", () => this._contrastCache.clear())), this._register(this._optionsService.onSpecificOptionChange("theme", () => this._setTheme(this._optionsService.rawOptions.theme)));
    }
    get colors() {
      return this._colors;
    }
    _setTheme(e = {}) {
      let i = this._colors;
      if (i.foreground = K(e.foreground, St), i.background = K(e.background, Ki), i.cursor = U.blend(i.background, K(e.cursor, tl)), i.cursorAccent = U.blend(i.background, K(e.cursorAccent, il)), i.selectionBackgroundTransparent = K(e.selectionBackground, Ui), i.selectionBackgroundOpaque = U.blend(i.background, i.selectionBackgroundTransparent), i.selectionInactiveBackgroundTransparent = K(e.selectionInactiveBackground, i.selectionBackgroundTransparent), i.selectionInactiveBackgroundOpaque = U.blend(i.background, i.selectionInactiveBackgroundTransparent), i.selectionForeground = e.selectionForeground ? K(e.selectionForeground, ps) : void 0, i.selectionForeground === ps && (i.selectionForeground = void 0), U.isOpaque(i.selectionBackgroundTransparent) && (i.selectionBackgroundTransparent = U.opacity(i.selectionBackgroundTransparent, 0.3)), U.isOpaque(i.selectionInactiveBackgroundTransparent) && (i.selectionInactiveBackgroundTransparent = U.opacity(i.selectionInactiveBackgroundTransparent, 0.3)), i.scrollbarSliderBackground = K(e.scrollbarSliderBackground, U.opacity(i.foreground, 0.2)), i.scrollbarSliderHoverBackground = K(e.scrollbarSliderHoverBackground, U.opacity(i.foreground, 0.4)), i.scrollbarSliderActiveBackground = K(e.scrollbarSliderActiveBackground, U.opacity(i.foreground, 0.5)), i.overviewRulerBorder = K(e.overviewRulerBorder, Qa), i.ansi = re.slice(), i.ansi[0] = K(e.black, re[0]), i.ansi[1] = K(e.red, re[1]), i.ansi[2] = K(e.green, re[2]), i.ansi[3] = K(e.yellow, re[3]), i.ansi[4] = K(e.blue, re[4]), i.ansi[5] = K(e.magenta, re[5]), i.ansi[6] = K(e.cyan, re[6]), i.ansi[7] = K(e.white, re[7]), i.ansi[8] = K(e.brightBlack, re[8]), i.ansi[9] = K(e.brightRed, re[9]), i.ansi[10] = K(e.brightGreen, re[10]), i.ansi[11] = K(e.brightYellow, re[11]), i.ansi[12] = K(e.brightBlue, re[12]), i.ansi[13] = K(e.brightMagenta, re[13]), i.ansi[14] = K(e.brightCyan, re[14]), i.ansi[15] = K(e.brightWhite, re[15]), e.extendedAnsi) {
        let r = Math.min(i.ansi.length - 16, e.extendedAnsi.length);
        for (let n = 0; n < r; n++) i.ansi[n + 16] = K(e.extendedAnsi[n], re[n + 16]);
      }
      this._contrastCache.clear(), this._halfContrastCache.clear(), this._updateRestoreColors(), this._onChangeColors.fire(this.colors);
    }
    restoreColor(e) {
      this._restoreColor(e), this._onChangeColors.fire(this.colors);
    }
    _restoreColor(e) {
      if (e === void 0) {
        for (let i = 0; i < this._restoreColors.ansi.length; ++i) this._colors.ansi[i] = this._restoreColors.ansi[i];
        return;
      }
      switch (e) {
        case 256:
          this._colors.foreground = this._restoreColors.foreground;
          break;
        case 257:
          this._colors.background = this._restoreColors.background;
          break;
        case 258:
          this._colors.cursor = this._restoreColors.cursor;
          break;
        default:
          this._colors.ansi[e] = this._restoreColors.ansi[e];
      }
    }
    modifyColors(e) {
      e(this._colors), this._onChangeColors.fire(this.colors);
    }
    _updateRestoreColors() {
      this._restoreColors = { foreground: this._colors.foreground, background: this._colors.background, cursor: this._colors.cursor, ansi: this._colors.ansi.slice() };
    }
  };
  ti = M2([S2(0, H)], ti);
  function K(s15, t2) {
    if (s15 !== void 0) try {
      return z2.toColor(s15);
    } catch {
    }
    return t2;
  }
  var Rs = class {
    constructor(...t2) {
      this._entries = /* @__PURE__ */ new Map();
      for (let [e, i] of t2) this.set(e, i);
    }
    set(t2, e) {
      let i = this._entries.get(t2);
      return this._entries.set(t2, e), i;
    }
    forEach(t2) {
      for (let [e, i] of this._entries.entries()) t2(e, i);
    }
    has(t2) {
      return this._entries.has(t2);
    }
    get(t2) {
      return this._entries.get(t2);
    }
  };
  var ln = class {
    constructor() {
      this._services = new Rs();
      this._services.set(xt, this);
    }
    setService(t2, e) {
      this._services.set(t2, e);
    }
    getService(t2) {
      return this._services.get(t2);
    }
    createInstance(t2, ...e) {
      let i = Xs(t2).sort((o, l) => o.index - l.index), r = [];
      for (let o of i) {
        let l = this._services.get(o.id);
        if (!l) throw new Error(`[createInstance] ${t2.name} depends on UNKNOWN service ${o.id._id}.`);
        r.push(l);
      }
      let n = i.length > 0 ? i[0].index : e.length;
      if (e.length !== n) throw new Error(`[createInstance] First service dependency of ${t2.name} at position ${n + 1} conflicts with ${e.length} static arguments`);
      return new t2(...e, ...r);
    }
  };
  var ec = { trace: 0, debug: 1, info: 2, warn: 3, error: 4, off: 5 };
  var tc = "xterm.js: ";
  var ii = class extends D2 {
    constructor(e) {
      super();
      this._optionsService = e;
      this._logLevel = 5;
      this._updateLogLevel(), this._register(this._optionsService.onSpecificOptionChange("logLevel", () => this._updateLogLevel())), ic = this;
    }
    get logLevel() {
      return this._logLevel;
    }
    _updateLogLevel() {
      this._logLevel = ec[this._optionsService.rawOptions.logLevel];
    }
    _evalLazyOptionalParams(e) {
      for (let i = 0; i < e.length; i++) typeof e[i] == "function" && (e[i] = e[i]());
    }
    _log(e, i, r) {
      this._evalLazyOptionalParams(r), e.call(console, (this._optionsService.options.logger ? "" : tc) + i, ...r);
    }
    trace(e, ...i) {
      this._logLevel <= 0 && this._log(this._optionsService.options.logger?.trace.bind(this._optionsService.options.logger) ?? console.log, e, i);
    }
    debug(e, ...i) {
      this._logLevel <= 1 && this._log(this._optionsService.options.logger?.debug.bind(this._optionsService.options.logger) ?? console.log, e, i);
    }
    info(e, ...i) {
      this._logLevel <= 2 && this._log(this._optionsService.options.logger?.info.bind(this._optionsService.options.logger) ?? console.info, e, i);
    }
    warn(e, ...i) {
      this._logLevel <= 3 && this._log(this._optionsService.options.logger?.warn.bind(this._optionsService.options.logger) ?? console.warn, e, i);
    }
    error(e, ...i) {
      this._logLevel <= 4 && this._log(this._optionsService.options.logger?.error.bind(this._optionsService.options.logger) ?? console.error, e, i);
    }
  };
  ii = M2([S2(0, H)], ii);
  var ic;
  var zi = class extends D2 {
    constructor(e) {
      super();
      this._maxLength = e;
      this.onDeleteEmitter = this._register(new v2());
      this.onDelete = this.onDeleteEmitter.event;
      this.onInsertEmitter = this._register(new v2());
      this.onInsert = this.onInsertEmitter.event;
      this.onTrimEmitter = this._register(new v2());
      this.onTrim = this.onTrimEmitter.event;
      this._array = new Array(this._maxLength), this._startIndex = 0, this._length = 0;
    }
    get maxLength() {
      return this._maxLength;
    }
    set maxLength(e) {
      if (this._maxLength === e) return;
      let i = new Array(e);
      for (let r = 0; r < Math.min(e, this.length); r++) i[r] = this._array[this._getCyclicIndex(r)];
      this._array = i, this._maxLength = e, this._startIndex = 0;
    }
    get length() {
      return this._length;
    }
    set length(e) {
      if (e > this._length) for (let i = this._length; i < e; i++) this._array[i] = void 0;
      this._length = e;
    }
    get(e) {
      return this._array[this._getCyclicIndex(e)];
    }
    set(e, i) {
      this._array[this._getCyclicIndex(e)] = i;
    }
    push(e) {
      this._array[this._getCyclicIndex(this._length)] = e, this._length === this._maxLength ? (this._startIndex = ++this._startIndex % this._maxLength, this.onTrimEmitter.fire(1)) : this._length++;
    }
    recycle() {
      if (this._length !== this._maxLength) throw new Error("Can only recycle when the buffer is full");
      return this._startIndex = ++this._startIndex % this._maxLength, this.onTrimEmitter.fire(1), this._array[this._getCyclicIndex(this._length - 1)];
    }
    get isFull() {
      return this._length === this._maxLength;
    }
    pop() {
      return this._array[this._getCyclicIndex(this._length-- - 1)];
    }
    splice(e, i, ...r) {
      if (i) {
        for (let n = e; n < this._length - i; n++) this._array[this._getCyclicIndex(n)] = this._array[this._getCyclicIndex(n + i)];
        this._length -= i, this.onDeleteEmitter.fire({ index: e, amount: i });
      }
      for (let n = this._length - 1; n >= e; n--) this._array[this._getCyclicIndex(n + r.length)] = this._array[this._getCyclicIndex(n)];
      for (let n = 0; n < r.length; n++) this._array[this._getCyclicIndex(e + n)] = r[n];
      if (r.length && this.onInsertEmitter.fire({ index: e, amount: r.length }), this._length + r.length > this._maxLength) {
        let n = this._length + r.length - this._maxLength;
        this._startIndex += n, this._length = this._maxLength, this.onTrimEmitter.fire(n);
      } else this._length += r.length;
    }
    trimStart(e) {
      e > this._length && (e = this._length), this._startIndex += e, this._length -= e, this.onTrimEmitter.fire(e);
    }
    shiftElements(e, i, r) {
      if (!(i <= 0)) {
        if (e < 0 || e >= this._length) throw new Error("start argument out of range");
        if (e + r < 0) throw new Error("Cannot shift elements in list beyond index 0");
        if (r > 0) {
          for (let o = i - 1; o >= 0; o--) this.set(e + o + r, this.get(e + o));
          let n = e + i + r - this._length;
          if (n > 0) for (this._length += n; this._length > this._maxLength; ) this._length--, this._startIndex++, this.onTrimEmitter.fire(1);
        } else for (let n = 0; n < i; n++) this.set(e + n + r, this.get(e + n));
      }
    }
    _getCyclicIndex(e) {
      return (this._startIndex + e) % this._maxLength;
    }
  };
  var B2 = 3;
  var X = Object.freeze(new De());
  var an = 0;
  var Ls = 2;
  var Ze = class s12 {
    constructor(t2, e, i = false) {
      this.isWrapped = i;
      this._combined = {};
      this._extendedAttrs = {};
      this._data = new Uint32Array(t2 * B2);
      let r = e || q.fromCharData([0, ir, 1, 0]);
      for (let n = 0; n < t2; ++n) this.setCell(n, r);
      this.length = t2;
    }
    get(t2) {
      let e = this._data[t2 * B2 + 0], i = e & 2097151;
      return [this._data[t2 * B2 + 1], e & 2097152 ? this._combined[t2] : i ? Ce(i) : "", e >> 22, e & 2097152 ? this._combined[t2].charCodeAt(this._combined[t2].length - 1) : i];
    }
    set(t2, e) {
      this._data[t2 * B2 + 1] = e[0], e[1].length > 1 ? (this._combined[t2] = e[1], this._data[t2 * B2 + 0] = t2 | 2097152 | e[2] << 22) : this._data[t2 * B2 + 0] = e[1].charCodeAt(0) | e[2] << 22;
    }
    getWidth(t2) {
      return this._data[t2 * B2 + 0] >> 22;
    }
    hasWidth(t2) {
      return this._data[t2 * B2 + 0] & 12582912;
    }
    getFg(t2) {
      return this._data[t2 * B2 + 1];
    }
    getBg(t2) {
      return this._data[t2 * B2 + 2];
    }
    hasContent(t2) {
      return this._data[t2 * B2 + 0] & 4194303;
    }
    getCodePoint(t2) {
      let e = this._data[t2 * B2 + 0];
      return e & 2097152 ? this._combined[t2].charCodeAt(this._combined[t2].length - 1) : e & 2097151;
    }
    isCombined(t2) {
      return this._data[t2 * B2 + 0] & 2097152;
    }
    getString(t2) {
      let e = this._data[t2 * B2 + 0];
      return e & 2097152 ? this._combined[t2] : e & 2097151 ? Ce(e & 2097151) : "";
    }
    isProtected(t2) {
      return this._data[t2 * B2 + 2] & 536870912;
    }
    loadCell(t2, e) {
      return an = t2 * B2, e.content = this._data[an + 0], e.fg = this._data[an + 1], e.bg = this._data[an + 2], e.content & 2097152 && (e.combinedData = this._combined[t2]), e.bg & 268435456 && (e.extended = this._extendedAttrs[t2]), e;
    }
    setCell(t2, e) {
      e.content & 2097152 && (this._combined[t2] = e.combinedData), e.bg & 268435456 && (this._extendedAttrs[t2] = e.extended), this._data[t2 * B2 + 0] = e.content, this._data[t2 * B2 + 1] = e.fg, this._data[t2 * B2 + 2] = e.bg;
    }
    setCellFromCodepoint(t2, e, i, r) {
      r.bg & 268435456 && (this._extendedAttrs[t2] = r.extended), this._data[t2 * B2 + 0] = e | i << 22, this._data[t2 * B2 + 1] = r.fg, this._data[t2 * B2 + 2] = r.bg;
    }
    addCodepointToCell(t2, e, i) {
      let r = this._data[t2 * B2 + 0];
      r & 2097152 ? this._combined[t2] += Ce(e) : r & 2097151 ? (this._combined[t2] = Ce(r & 2097151) + Ce(e), r &= -2097152, r |= 2097152) : r = e | 1 << 22, i && (r &= -12582913, r |= i << 22), this._data[t2 * B2 + 0] = r;
    }
    insertCells(t2, e, i) {
      if (t2 %= this.length, t2 && this.getWidth(t2 - 1) === 2 && this.setCellFromCodepoint(t2 - 1, 0, 1, i), e < this.length - t2) {
        let r = new q();
        for (let n = this.length - t2 - e - 1; n >= 0; --n) this.setCell(t2 + e + n, this.loadCell(t2 + n, r));
        for (let n = 0; n < e; ++n) this.setCell(t2 + n, i);
      } else for (let r = t2; r < this.length; ++r) this.setCell(r, i);
      this.getWidth(this.length - 1) === 2 && this.setCellFromCodepoint(this.length - 1, 0, 1, i);
    }
    deleteCells(t2, e, i) {
      if (t2 %= this.length, e < this.length - t2) {
        let r = new q();
        for (let n = 0; n < this.length - t2 - e; ++n) this.setCell(t2 + n, this.loadCell(t2 + e + n, r));
        for (let n = this.length - e; n < this.length; ++n) this.setCell(n, i);
      } else for (let r = t2; r < this.length; ++r) this.setCell(r, i);
      t2 && this.getWidth(t2 - 1) === 2 && this.setCellFromCodepoint(t2 - 1, 0, 1, i), this.getWidth(t2) === 0 && !this.hasContent(t2) && this.setCellFromCodepoint(t2, 0, 1, i);
    }
    replaceCells(t2, e, i, r = false) {
      if (r) {
        for (t2 && this.getWidth(t2 - 1) === 2 && !this.isProtected(t2 - 1) && this.setCellFromCodepoint(t2 - 1, 0, 1, i), e < this.length && this.getWidth(e - 1) === 2 && !this.isProtected(e) && this.setCellFromCodepoint(e, 0, 1, i); t2 < e && t2 < this.length; ) this.isProtected(t2) || this.setCell(t2, i), t2++;
        return;
      }
      for (t2 && this.getWidth(t2 - 1) === 2 && this.setCellFromCodepoint(t2 - 1, 0, 1, i), e < this.length && this.getWidth(e - 1) === 2 && this.setCellFromCodepoint(e, 0, 1, i); t2 < e && t2 < this.length; ) this.setCell(t2++, i);
    }
    resize(t2, e) {
      if (t2 === this.length) return this._data.length * 4 * Ls < this._data.buffer.byteLength;
      let i = t2 * B2;
      if (t2 > this.length) {
        if (this._data.buffer.byteLength >= i * 4) this._data = new Uint32Array(this._data.buffer, 0, i);
        else {
          let r = new Uint32Array(i);
          r.set(this._data), this._data = r;
        }
        for (let r = this.length; r < t2; ++r) this.setCell(r, e);
      } else {
        this._data = this._data.subarray(0, i);
        let r = Object.keys(this._combined);
        for (let o = 0; o < r.length; o++) {
          let l = parseInt(r[o], 10);
          l >= t2 && delete this._combined[l];
        }
        let n = Object.keys(this._extendedAttrs);
        for (let o = 0; o < n.length; o++) {
          let l = parseInt(n[o], 10);
          l >= t2 && delete this._extendedAttrs[l];
        }
      }
      return this.length = t2, i * 4 * Ls < this._data.buffer.byteLength;
    }
    cleanupMemory() {
      if (this._data.length * 4 * Ls < this._data.buffer.byteLength) {
        let t2 = new Uint32Array(this._data.length);
        return t2.set(this._data), this._data = t2, 1;
      }
      return 0;
    }
    fill(t2, e = false) {
      if (e) {
        for (let i = 0; i < this.length; ++i) this.isProtected(i) || this.setCell(i, t2);
        return;
      }
      this._combined = {}, this._extendedAttrs = {};
      for (let i = 0; i < this.length; ++i) this.setCell(i, t2);
    }
    copyFrom(t2) {
      this.length !== t2.length ? this._data = new Uint32Array(t2._data) : this._data.set(t2._data), this.length = t2.length, this._combined = {};
      for (let e in t2._combined) this._combined[e] = t2._combined[e];
      this._extendedAttrs = {};
      for (let e in t2._extendedAttrs) this._extendedAttrs[e] = t2._extendedAttrs[e];
      this.isWrapped = t2.isWrapped;
    }
    clone() {
      let t2 = new s12(0);
      t2._data = new Uint32Array(this._data), t2.length = this.length;
      for (let e in this._combined) t2._combined[e] = this._combined[e];
      for (let e in this._extendedAttrs) t2._extendedAttrs[e] = this._extendedAttrs[e];
      return t2.isWrapped = this.isWrapped, t2;
    }
    getTrimmedLength() {
      for (let t2 = this.length - 1; t2 >= 0; --t2) if (this._data[t2 * B2 + 0] & 4194303) return t2 + (this._data[t2 * B2 + 0] >> 22);
      return 0;
    }
    getNoBgTrimmedLength() {
      for (let t2 = this.length - 1; t2 >= 0; --t2) if (this._data[t2 * B2 + 0] & 4194303 || this._data[t2 * B2 + 2] & 50331648) return t2 + (this._data[t2 * B2 + 0] >> 22);
      return 0;
    }
    copyCellsFrom(t2, e, i, r, n) {
      let o = t2._data;
      if (n) for (let a = r - 1; a >= 0; a--) {
        for (let u = 0; u < B2; u++) this._data[(i + a) * B2 + u] = o[(e + a) * B2 + u];
        o[(e + a) * B2 + 2] & 268435456 && (this._extendedAttrs[i + a] = t2._extendedAttrs[e + a]);
      }
      else for (let a = 0; a < r; a++) {
        for (let u = 0; u < B2; u++) this._data[(i + a) * B2 + u] = o[(e + a) * B2 + u];
        o[(e + a) * B2 + 2] & 268435456 && (this._extendedAttrs[i + a] = t2._extendedAttrs[e + a]);
      }
      let l = Object.keys(t2._combined);
      for (let a = 0; a < l.length; a++) {
        let u = parseInt(l[a], 10);
        u >= e && (this._combined[u - e + i] = t2._combined[u]);
      }
    }
    translateToString(t2, e, i, r) {
      e = e ?? 0, i = i ?? this.length, t2 && (i = Math.min(i, this.getTrimmedLength())), r && (r.length = 0);
      let n = "";
      for (; e < i; ) {
        let o = this._data[e * B2 + 0], l = o & 2097151, a = o & 2097152 ? this._combined[e] : l ? Ce(l) : we;
        if (n += a, r) for (let u = 0; u < a.length; ++u) r.push(e);
        e += o >> 22 || 1;
      }
      return r && r.push(e), n;
    }
  };
  function sl(s15, t2, e, i, r, n) {
    let o = [];
    for (let l = 0; l < s15.length - 1; l++) {
      let a = l, u = s15.get(++a);
      if (!u.isWrapped) continue;
      let h2 = [s15.get(l)];
      for (; a < s15.length && u.isWrapped; ) h2.push(u), u = s15.get(++a);
      if (!n && i >= l && i < a) {
        l += h2.length - 1;
        continue;
      }
      let c = 0, d = ri(h2, c, t2), _2 = 1, p2 = 0;
      for (; _2 < h2.length; ) {
        let f = ri(h2, _2, t2), A2 = f - p2, R = e - d, O2 = Math.min(A2, R);
        h2[c].copyCellsFrom(h2[_2], p2, d, O2, false), d += O2, d === e && (c++, d = 0), p2 += O2, p2 === f && (_2++, p2 = 0), d === 0 && c !== 0 && h2[c - 1].getWidth(e - 1) === 2 && (h2[c].copyCellsFrom(h2[c - 1], e - 1, d++, 1, false), h2[c - 1].setCell(e - 1, r));
      }
      h2[c].replaceCells(d, e, r);
      let m2 = 0;
      for (let f = h2.length - 1; f > 0 && (f > c || h2[f].getTrimmedLength() === 0); f--) m2++;
      m2 > 0 && (o.push(l + h2.length - m2), o.push(m2)), l += h2.length - 1;
    }
    return o;
  }
  function ol(s15, t2) {
    let e = [], i = 0, r = t2[i], n = 0;
    for (let o = 0; o < s15.length; o++) if (r === o) {
      let l = t2[++i];
      s15.onDeleteEmitter.fire({ index: o - n, amount: l }), o += l - 1, n += l, r = t2[++i];
    } else e.push(o);
    return { layout: e, countRemoved: n };
  }
  function ll(s15, t2) {
    let e = [];
    for (let i = 0; i < t2.length; i++) e.push(s15.get(t2[i]));
    for (let i = 0; i < e.length; i++) s15.set(i, e[i]);
    s15.length = t2.length;
  }
  function al(s15, t2, e) {
    let i = [], r = s15.map((a, u) => ri(s15, u, t2)).reduce((a, u) => a + u), n = 0, o = 0, l = 0;
    for (; l < r; ) {
      if (r - l < e) {
        i.push(r - l);
        break;
      }
      n += e;
      let a = ri(s15, o, t2);
      n > a && (n -= a, o++);
      let u = s15[o].getWidth(n - 1) === 2;
      u && n--;
      let h2 = u ? e - 1 : e;
      i.push(h2), l += h2;
    }
    return i;
  }
  function ri(s15, t2, e) {
    if (t2 === s15.length - 1) return s15[t2].getTrimmedLength();
    let i = !s15[t2].hasContent(e - 1) && s15[t2].getWidth(e - 1) === 1, r = s15[t2 + 1].getWidth(0) === 2;
    return i && r ? e - 1 : e;
  }
  var un = class un2 {
    constructor(t2) {
      this.line = t2;
      this.isDisposed = false;
      this._disposables = [];
      this._id = un2._nextId++;
      this._onDispose = this.register(new v2());
      this.onDispose = this._onDispose.event;
    }
    get id() {
      return this._id;
    }
    dispose() {
      this.isDisposed || (this.isDisposed = true, this.line = -1, this._onDispose.fire(), Ne(this._disposables), this._disposables.length = 0);
    }
    register(t2) {
      return this._disposables.push(t2), t2;
    }
  };
  un._nextId = 1;
  var cn = un;
  var ne = {};
  var Je = ne.B;
  ne[0] = { "`": "\u25C6", a: "\u2592", b: "\u2409", c: "\u240C", d: "\u240D", e: "\u240A", f: "\xB0", g: "\xB1", h: "\u2424", i: "\u240B", j: "\u2518", k: "\u2510", l: "\u250C", m: "\u2514", n: "\u253C", o: "\u23BA", p: "\u23BB", q: "\u2500", r: "\u23BC", s: "\u23BD", t: "\u251C", u: "\u2524", v: "\u2534", w: "\u252C", x: "\u2502", y: "\u2264", z: "\u2265", "{": "\u03C0", "|": "\u2260", "}": "\xA3", "~": "\xB7" };
  ne.A = { "#": "\xA3" };
  ne.B = void 0;
  ne[4] = { "#": "\xA3", "@": "\xBE", "[": "ij", "\\": "\xBD", "]": "|", "{": "\xA8", "|": "f", "}": "\xBC", "~": "\xB4" };
  ne.C = ne[5] = { "[": "\xC4", "\\": "\xD6", "]": "\xC5", "^": "\xDC", "`": "\xE9", "{": "\xE4", "|": "\xF6", "}": "\xE5", "~": "\xFC" };
  ne.R = { "#": "\xA3", "@": "\xE0", "[": "\xB0", "\\": "\xE7", "]": "\xA7", "{": "\xE9", "|": "\xF9", "}": "\xE8", "~": "\xA8" };
  ne.Q = { "@": "\xE0", "[": "\xE2", "\\": "\xE7", "]": "\xEA", "^": "\xEE", "`": "\xF4", "{": "\xE9", "|": "\xF9", "}": "\xE8", "~": "\xFB" };
  ne.K = { "@": "\xA7", "[": "\xC4", "\\": "\xD6", "]": "\xDC", "{": "\xE4", "|": "\xF6", "}": "\xFC", "~": "\xDF" };
  ne.Y = { "#": "\xA3", "@": "\xA7", "[": "\xB0", "\\": "\xE7", "]": "\xE9", "`": "\xF9", "{": "\xE0", "|": "\xF2", "}": "\xE8", "~": "\xEC" };
  ne.E = ne[6] = { "@": "\xC4", "[": "\xC6", "\\": "\xD8", "]": "\xC5", "^": "\xDC", "`": "\xE4", "{": "\xE6", "|": "\xF8", "}": "\xE5", "~": "\xFC" };
  ne.Z = { "#": "\xA3", "@": "\xA7", "[": "\xA1", "\\": "\xD1", "]": "\xBF", "{": "\xB0", "|": "\xF1", "}": "\xE7" };
  ne.H = ne[7] = { "@": "\xC9", "[": "\xC4", "\\": "\xD6", "]": "\xC5", "^": "\xDC", "`": "\xE9", "{": "\xE4", "|": "\xF6", "}": "\xE5", "~": "\xFC" };
  ne["="] = { "#": "\xF9", "@": "\xE0", "[": "\xE9", "\\": "\xE7", "]": "\xEA", "^": "\xEE", _: "\xE8", "`": "\xF4", "{": "\xE4", "|": "\xF6", "}": "\xFC", "~": "\xFB" };
  var cl = 4294967295;
  var $i = class {
    constructor(t2, e, i) {
      this._hasScrollback = t2;
      this._optionsService = e;
      this._bufferService = i;
      this.ydisp = 0;
      this.ybase = 0;
      this.y = 0;
      this.x = 0;
      this.tabs = {};
      this.savedY = 0;
      this.savedX = 0;
      this.savedCurAttrData = X.clone();
      this.savedCharset = Je;
      this.markers = [];
      this._nullCell = q.fromCharData([0, ir, 1, 0]);
      this._whitespaceCell = q.fromCharData([0, we, 1, 32]);
      this._isClearing = false;
      this._memoryCleanupQueue = new Jt();
      this._memoryCleanupPosition = 0;
      this._cols = this._bufferService.cols, this._rows = this._bufferService.rows, this.lines = new zi(this._getCorrectBufferLength(this._rows)), this.scrollTop = 0, this.scrollBottom = this._rows - 1, this.setupTabStops();
    }
    getNullCell(t2) {
      return t2 ? (this._nullCell.fg = t2.fg, this._nullCell.bg = t2.bg, this._nullCell.extended = t2.extended) : (this._nullCell.fg = 0, this._nullCell.bg = 0, this._nullCell.extended = new rt()), this._nullCell;
    }
    getWhitespaceCell(t2) {
      return t2 ? (this._whitespaceCell.fg = t2.fg, this._whitespaceCell.bg = t2.bg, this._whitespaceCell.extended = t2.extended) : (this._whitespaceCell.fg = 0, this._whitespaceCell.bg = 0, this._whitespaceCell.extended = new rt()), this._whitespaceCell;
    }
    getBlankLine(t2, e) {
      return new Ze(this._bufferService.cols, this.getNullCell(t2), e);
    }
    get hasScrollback() {
      return this._hasScrollback && this.lines.maxLength > this._rows;
    }
    get isCursorInViewport() {
      let e = this.ybase + this.y - this.ydisp;
      return e >= 0 && e < this._rows;
    }
    _getCorrectBufferLength(t2) {
      if (!this._hasScrollback) return t2;
      let e = t2 + this._optionsService.rawOptions.scrollback;
      return e > cl ? cl : e;
    }
    fillViewportRows(t2) {
      if (this.lines.length === 0) {
        t2 === void 0 && (t2 = X);
        let e = this._rows;
        for (; e--; ) this.lines.push(this.getBlankLine(t2));
      }
    }
    clear() {
      this.ydisp = 0, this.ybase = 0, this.y = 0, this.x = 0, this.lines = new zi(this._getCorrectBufferLength(this._rows)), this.scrollTop = 0, this.scrollBottom = this._rows - 1, this.setupTabStops();
    }
    resize(t2, e) {
      let i = this.getNullCell(X), r = 0, n = this._getCorrectBufferLength(e);
      if (n > this.lines.maxLength && (this.lines.maxLength = n), this.lines.length > 0) {
        if (this._cols < t2) for (let l = 0; l < this.lines.length; l++) r += +this.lines.get(l).resize(t2, i);
        let o = 0;
        if (this._rows < e) for (let l = this._rows; l < e; l++) this.lines.length < e + this.ybase && (this._optionsService.rawOptions.windowsMode || this._optionsService.rawOptions.windowsPty.backend !== void 0 || this._optionsService.rawOptions.windowsPty.buildNumber !== void 0 ? this.lines.push(new Ze(t2, i)) : this.ybase > 0 && this.lines.length <= this.ybase + this.y + o + 1 ? (this.ybase--, o++, this.ydisp > 0 && this.ydisp--) : this.lines.push(new Ze(t2, i)));
        else for (let l = this._rows; l > e; l--) this.lines.length > e + this.ybase && (this.lines.length > this.ybase + this.y + 1 ? this.lines.pop() : (this.ybase++, this.ydisp++));
        if (n < this.lines.maxLength) {
          let l = this.lines.length - n;
          l > 0 && (this.lines.trimStart(l), this.ybase = Math.max(this.ybase - l, 0), this.ydisp = Math.max(this.ydisp - l, 0), this.savedY = Math.max(this.savedY - l, 0)), this.lines.maxLength = n;
        }
        this.x = Math.min(this.x, t2 - 1), this.y = Math.min(this.y, e - 1), o && (this.y += o), this.savedX = Math.min(this.savedX, t2 - 1), this.scrollTop = 0;
      }
      if (this.scrollBottom = e - 1, this._isReflowEnabled && (this._reflow(t2, e), this._cols > t2)) for (let o = 0; o < this.lines.length; o++) r += +this.lines.get(o).resize(t2, i);
      this._cols = t2, this._rows = e, this._memoryCleanupQueue.clear(), r > 0.1 * this.lines.length && (this._memoryCleanupPosition = 0, this._memoryCleanupQueue.enqueue(() => this._batchedMemoryCleanup()));
    }
    _batchedMemoryCleanup() {
      let t2 = true;
      this._memoryCleanupPosition >= this.lines.length && (this._memoryCleanupPosition = 0, t2 = false);
      let e = 0;
      for (; this._memoryCleanupPosition < this.lines.length; ) if (e += this.lines.get(this._memoryCleanupPosition++).cleanupMemory(), e > 100) return true;
      return t2;
    }
    get _isReflowEnabled() {
      let t2 = this._optionsService.rawOptions.windowsPty;
      return t2 && t2.buildNumber ? this._hasScrollback && t2.backend === "conpty" && t2.buildNumber >= 21376 : this._hasScrollback && !this._optionsService.rawOptions.windowsMode;
    }
    _reflow(t2, e) {
      this._cols !== t2 && (t2 > this._cols ? this._reflowLarger(t2, e) : this._reflowSmaller(t2, e));
    }
    _reflowLarger(t2, e) {
      let i = this._optionsService.rawOptions.reflowCursorLine, r = sl(this.lines, this._cols, t2, this.ybase + this.y, this.getNullCell(X), i);
      if (r.length > 0) {
        let n = ol(this.lines, r);
        ll(this.lines, n.layout), this._reflowLargerAdjustViewport(t2, e, n.countRemoved);
      }
    }
    _reflowLargerAdjustViewport(t2, e, i) {
      let r = this.getNullCell(X), n = i;
      for (; n-- > 0; ) this.ybase === 0 ? (this.y > 0 && this.y--, this.lines.length < e && this.lines.push(new Ze(t2, r))) : (this.ydisp === this.ybase && this.ydisp--, this.ybase--);
      this.savedY = Math.max(this.savedY - i, 0);
    }
    _reflowSmaller(t2, e) {
      let i = this._optionsService.rawOptions.reflowCursorLine, r = this.getNullCell(X), n = [], o = 0;
      for (let l = this.lines.length - 1; l >= 0; l--) {
        let a = this.lines.get(l);
        if (!a || !a.isWrapped && a.getTrimmedLength() <= t2) continue;
        let u = [a];
        for (; a.isWrapped && l > 0; ) a = this.lines.get(--l), u.unshift(a);
        if (!i) {
          let I2 = this.ybase + this.y;
          if (I2 >= l && I2 < l + u.length) continue;
        }
        let h2 = u[u.length - 1].getTrimmedLength(), c = al(u, this._cols, t2), d = c.length - u.length, _2;
        this.ybase === 0 && this.y !== this.lines.length - 1 ? _2 = Math.max(0, this.y - this.lines.maxLength + d) : _2 = Math.max(0, this.lines.length - this.lines.maxLength + d);
        let p2 = [];
        for (let I2 = 0; I2 < d; I2++) {
          let k2 = this.getBlankLine(X, true);
          p2.push(k2);
        }
        p2.length > 0 && (n.push({ start: l + u.length + o, newLines: p2 }), o += p2.length), u.push(...p2);
        let m2 = c.length - 1, f = c[m2];
        f === 0 && (m2--, f = c[m2]);
        let A2 = u.length - d - 1, R = h2;
        for (; A2 >= 0; ) {
          let I2 = Math.min(R, f);
          if (u[m2] === void 0) break;
          if (u[m2].copyCellsFrom(u[A2], R - I2, f - I2, I2, true), f -= I2, f === 0 && (m2--, f = c[m2]), R -= I2, R === 0) {
            A2--;
            let k2 = Math.max(A2, 0);
            R = ri(u, k2, this._cols);
          }
        }
        for (let I2 = 0; I2 < u.length; I2++) c[I2] < t2 && u[I2].setCell(c[I2], r);
        let O2 = d - _2;
        for (; O2-- > 0; ) this.ybase === 0 ? this.y < e - 1 ? (this.y++, this.lines.pop()) : (this.ybase++, this.ydisp++) : this.ybase < Math.min(this.lines.maxLength, this.lines.length + o) - e && (this.ybase === this.ydisp && this.ydisp++, this.ybase++);
        this.savedY = Math.min(this.savedY + d, this.ybase + e - 1);
      }
      if (n.length > 0) {
        let l = [], a = [];
        for (let f = 0; f < this.lines.length; f++) a.push(this.lines.get(f));
        let u = this.lines.length, h2 = u - 1, c = 0, d = n[c];
        this.lines.length = Math.min(this.lines.maxLength, this.lines.length + o);
        let _2 = 0;
        for (let f = Math.min(this.lines.maxLength - 1, u + o - 1); f >= 0; f--) if (d && d.start > h2 + _2) {
          for (let A2 = d.newLines.length - 1; A2 >= 0; A2--) this.lines.set(f--, d.newLines[A2]);
          f++, l.push({ index: h2 + 1, amount: d.newLines.length }), _2 += d.newLines.length, d = n[++c];
        } else this.lines.set(f, a[h2--]);
        let p2 = 0;
        for (let f = l.length - 1; f >= 0; f--) l[f].index += p2, this.lines.onInsertEmitter.fire(l[f]), p2 += l[f].amount;
        let m2 = Math.max(0, u + o - this.lines.maxLength);
        m2 > 0 && this.lines.onTrimEmitter.fire(m2);
      }
    }
    translateBufferLineToString(t2, e, i = 0, r) {
      let n = this.lines.get(t2);
      return n ? n.translateToString(e, i, r) : "";
    }
    getWrappedRangeForLine(t2) {
      let e = t2, i = t2;
      for (; e > 0 && this.lines.get(e).isWrapped; ) e--;
      for (; i + 1 < this.lines.length && this.lines.get(i + 1).isWrapped; ) i++;
      return { first: e, last: i };
    }
    setupTabStops(t2) {
      for (t2 != null ? this.tabs[t2] || (t2 = this.prevStop(t2)) : (this.tabs = {}, t2 = 0); t2 < this._cols; t2 += this._optionsService.rawOptions.tabStopWidth) this.tabs[t2] = true;
    }
    prevStop(t2) {
      for (t2 == null && (t2 = this.x); !this.tabs[--t2] && t2 > 0; ) ;
      return t2 >= this._cols ? this._cols - 1 : t2 < 0 ? 0 : t2;
    }
    nextStop(t2) {
      for (t2 == null && (t2 = this.x); !this.tabs[++t2] && t2 < this._cols; ) ;
      return t2 >= this._cols ? this._cols - 1 : t2 < 0 ? 0 : t2;
    }
    clearMarkers(t2) {
      this._isClearing = true;
      for (let e = 0; e < this.markers.length; e++) this.markers[e].line === t2 && (this.markers[e].dispose(), this.markers.splice(e--, 1));
      this._isClearing = false;
    }
    clearAllMarkers() {
      this._isClearing = true;
      for (let t2 = 0; t2 < this.markers.length; t2++) this.markers[t2].dispose();
      this.markers.length = 0, this._isClearing = false;
    }
    addMarker(t2) {
      let e = new cn(t2);
      return this.markers.push(e), e.register(this.lines.onTrim((i) => {
        e.line -= i, e.line < 0 && e.dispose();
      })), e.register(this.lines.onInsert((i) => {
        e.line >= i.index && (e.line += i.amount);
      })), e.register(this.lines.onDelete((i) => {
        e.line >= i.index && e.line < i.index + i.amount && e.dispose(), e.line > i.index && (e.line -= i.amount);
      })), e.register(e.onDispose(() => this._removeMarker(e))), e;
    }
    _removeMarker(t2) {
      this._isClearing || this.markers.splice(this.markers.indexOf(t2), 1);
    }
  };
  var hn = class extends D2 {
    constructor(e, i) {
      super();
      this._optionsService = e;
      this._bufferService = i;
      this._onBufferActivate = this._register(new v2());
      this.onBufferActivate = this._onBufferActivate.event;
      this.reset(), this._register(this._optionsService.onSpecificOptionChange("scrollback", () => this.resize(this._bufferService.cols, this._bufferService.rows))), this._register(this._optionsService.onSpecificOptionChange("tabStopWidth", () => this.setupTabStops()));
    }
    reset() {
      this._normal = new $i(true, this._optionsService, this._bufferService), this._normal.fillViewportRows(), this._alt = new $i(false, this._optionsService, this._bufferService), this._activeBuffer = this._normal, this._onBufferActivate.fire({ activeBuffer: this._normal, inactiveBuffer: this._alt }), this.setupTabStops();
    }
    get alt() {
      return this._alt;
    }
    get active() {
      return this._activeBuffer;
    }
    get normal() {
      return this._normal;
    }
    activateNormalBuffer() {
      this._activeBuffer !== this._normal && (this._normal.x = this._alt.x, this._normal.y = this._alt.y, this._alt.clearAllMarkers(), this._alt.clear(), this._activeBuffer = this._normal, this._onBufferActivate.fire({ activeBuffer: this._normal, inactiveBuffer: this._alt }));
    }
    activateAltBuffer(e) {
      this._activeBuffer !== this._alt && (this._alt.fillViewportRows(e), this._alt.x = this._normal.x, this._alt.y = this._normal.y, this._activeBuffer = this._alt, this._onBufferActivate.fire({ activeBuffer: this._alt, inactiveBuffer: this._normal }));
    }
    resize(e, i) {
      this._normal.resize(e, i), this._alt.resize(e, i), this.setupTabStops(e);
    }
    setupTabStops(e) {
      this._normal.setupTabStops(e), this._alt.setupTabStops(e);
    }
  };
  var ks = 2;
  var Cs = 1;
  var ni = class extends D2 {
    constructor(e) {
      super();
      this.isUserScrolling = false;
      this._onResize = this._register(new v2());
      this.onResize = this._onResize.event;
      this._onScroll = this._register(new v2());
      this.onScroll = this._onScroll.event;
      this.cols = Math.max(e.rawOptions.cols || 0, ks), this.rows = Math.max(e.rawOptions.rows || 0, Cs), this.buffers = this._register(new hn(e, this)), this._register(this.buffers.onBufferActivate((i) => {
        this._onScroll.fire(i.activeBuffer.ydisp);
      }));
    }
    get buffer() {
      return this.buffers.active;
    }
    resize(e, i) {
      let r = this.cols !== e, n = this.rows !== i;
      this.cols = e, this.rows = i, this.buffers.resize(e, i), this._onResize.fire({ cols: e, rows: i, colsChanged: r, rowsChanged: n });
    }
    reset() {
      this.buffers.reset(), this.isUserScrolling = false;
    }
    scroll(e, i = false) {
      let r = this.buffer, n;
      n = this._cachedBlankLine, (!n || n.length !== this.cols || n.getFg(0) !== e.fg || n.getBg(0) !== e.bg) && (n = r.getBlankLine(e, i), this._cachedBlankLine = n), n.isWrapped = i;
      let o = r.ybase + r.scrollTop, l = r.ybase + r.scrollBottom;
      if (r.scrollTop === 0) {
        let a = r.lines.isFull;
        l === r.lines.length - 1 ? a ? r.lines.recycle().copyFrom(n) : r.lines.push(n.clone()) : r.lines.splice(l + 1, 0, n.clone()), a ? this.isUserScrolling && (r.ydisp = Math.max(r.ydisp - 1, 0)) : (r.ybase++, this.isUserScrolling || r.ydisp++);
      } else {
        let a = l - o + 1;
        r.lines.shiftElements(o + 1, a - 1, -1), r.lines.set(l, n.clone());
      }
      this.isUserScrolling || (r.ydisp = r.ybase), this._onScroll.fire(r.ydisp);
    }
    scrollLines(e, i) {
      let r = this.buffer;
      if (e < 0) {
        if (r.ydisp === 0) return;
        this.isUserScrolling = true;
      } else e + r.ydisp >= r.ybase && (this.isUserScrolling = false);
      let n = r.ydisp;
      r.ydisp = Math.max(Math.min(r.ydisp + e, r.ybase), 0), n !== r.ydisp && (i || this._onScroll.fire(r.ydisp));
    }
  };
  ni = M2([S2(0, H)], ni);
  var si = { cols: 80, rows: 24, cursorBlink: false, cursorStyle: "block", cursorWidth: 1, cursorInactiveStyle: "outline", customGlyphs: true, drawBoldTextInBrightColors: true, documentOverride: null, fastScrollModifier: "alt", fastScrollSensitivity: 5, fontFamily: "monospace", fontSize: 15, fontWeight: "normal", fontWeightBold: "bold", ignoreBracketedPasteMode: false, lineHeight: 1, letterSpacing: 0, linkHandler: null, logLevel: "info", logger: null, scrollback: 1e3, scrollOnEraseInDisplay: false, scrollOnUserInput: true, scrollSensitivity: 1, screenReaderMode: false, smoothScrollDuration: 0, macOptionIsMeta: false, macOptionClickForcesSelection: false, minimumContrastRatio: 1, disableStdin: false, allowProposedApi: false, allowTransparency: false, tabStopWidth: 8, theme: {}, reflowCursorLine: false, rescaleOverlappingGlyphs: false, rightClickSelectsWord: Zt, windowOptions: {}, windowsMode: false, windowsPty: {}, wordSeparator: " ()[]{}',\"`", altClickMovesCursor: true, convertEol: false, termName: "xterm", cancelEvents: false, overviewRuler: {} };
  var nc = ["normal", "bold", "100", "200", "300", "400", "500", "600", "700", "800", "900"];
  var dn = class extends D2 {
    constructor(e) {
      super();
      this._onOptionChange = this._register(new v2());
      this.onOptionChange = this._onOptionChange.event;
      let i = { ...si };
      for (let r in e) if (r in i) try {
        let n = e[r];
        i[r] = this._sanitizeAndValidateOption(r, n);
      } catch (n) {
        console.error(n);
      }
      this.rawOptions = i, this.options = { ...i }, this._setupOptions(), this._register(C(() => {
        this.rawOptions.linkHandler = null, this.rawOptions.documentOverride = null;
      }));
    }
    onSpecificOptionChange(e, i) {
      return this.onOptionChange((r) => {
        r === e && i(this.rawOptions[e]);
      });
    }
    onMultipleOptionChange(e, i) {
      return this.onOptionChange((r) => {
        e.indexOf(r) !== -1 && i();
      });
    }
    _setupOptions() {
      let e = (r) => {
        if (!(r in si)) throw new Error(`No option with key "${r}"`);
        return this.rawOptions[r];
      }, i = (r, n) => {
        if (!(r in si)) throw new Error(`No option with key "${r}"`);
        n = this._sanitizeAndValidateOption(r, n), this.rawOptions[r] !== n && (this.rawOptions[r] = n, this._onOptionChange.fire(r));
      };
      for (let r in this.rawOptions) {
        let n = { get: e.bind(this, r), set: i.bind(this, r) };
        Object.defineProperty(this.options, r, n);
      }
    }
    _sanitizeAndValidateOption(e, i) {
      switch (e) {
        case "cursorStyle":
          if (i || (i = si[e]), !sc(i)) throw new Error(`"${i}" is not a valid value for ${e}`);
          break;
        case "wordSeparator":
          i || (i = si[e]);
          break;
        case "fontWeight":
        case "fontWeightBold":
          if (typeof i == "number" && 1 <= i && i <= 1e3) break;
          i = nc.includes(i) ? i : si[e];
          break;
        case "cursorWidth":
          i = Math.floor(i);
        case "lineHeight":
        case "tabStopWidth":
          if (i < 1) throw new Error(`${e} cannot be less than 1, value: ${i}`);
          break;
        case "minimumContrastRatio":
          i = Math.max(1, Math.min(21, Math.round(i * 10) / 10));
          break;
        case "scrollback":
          if (i = Math.min(i, 4294967295), i < 0) throw new Error(`${e} cannot be less than 0, value: ${i}`);
          break;
        case "fastScrollSensitivity":
        case "scrollSensitivity":
          if (i <= 0) throw new Error(`${e} cannot be less than or equal to 0, value: ${i}`);
          break;
        case "rows":
        case "cols":
          if (!i && i !== 0) throw new Error(`${e} must be numeric, value: ${i}`);
          break;
        case "windowsPty":
          i = i ?? {};
          break;
      }
      return i;
    }
  };
  function sc(s15) {
    return s15 === "block" || s15 === "underline" || s15 === "bar";
  }
  function oi(s15, t2 = 5) {
    if (typeof s15 != "object") return s15;
    let e = Array.isArray(s15) ? [] : {};
    for (let i in s15) e[i] = t2 <= 1 ? s15[i] : s15[i] && oi(s15[i], t2 - 1);
    return e;
  }
  var ul = Object.freeze({ insertMode: false });
  var hl = Object.freeze({ applicationCursorKeys: false, applicationKeypad: false, bracketedPasteMode: false, cursorBlink: void 0, cursorStyle: void 0, origin: false, reverseWraparound: false, sendFocus: false, synchronizedOutput: false, wraparound: true });
  var li = class extends D2 {
    constructor(e, i, r) {
      super();
      this._bufferService = e;
      this._logService = i;
      this._optionsService = r;
      this.isCursorInitialized = false;
      this.isCursorHidden = false;
      this._onData = this._register(new v2());
      this.onData = this._onData.event;
      this._onUserInput = this._register(new v2());
      this.onUserInput = this._onUserInput.event;
      this._onBinary = this._register(new v2());
      this.onBinary = this._onBinary.event;
      this._onRequestScrollToBottom = this._register(new v2());
      this.onRequestScrollToBottom = this._onRequestScrollToBottom.event;
      this.modes = oi(ul), this.decPrivateModes = oi(hl);
    }
    reset() {
      this.modes = oi(ul), this.decPrivateModes = oi(hl);
    }
    triggerDataEvent(e, i = false) {
      if (this._optionsService.rawOptions.disableStdin) return;
      let r = this._bufferService.buffer;
      i && this._optionsService.rawOptions.scrollOnUserInput && r.ybase !== r.ydisp && this._onRequestScrollToBottom.fire(), i && this._onUserInput.fire(), this._logService.debug(`sending data "${e}"`), this._logService.trace("sending data (codes)", () => e.split("").map((n) => n.charCodeAt(0))), this._onData.fire(e);
    }
    triggerBinaryEvent(e) {
      this._optionsService.rawOptions.disableStdin || (this._logService.debug(`sending binary "${e}"`), this._logService.trace("sending binary (codes)", () => e.split("").map((i) => i.charCodeAt(0))), this._onBinary.fire(e));
    }
  };
  li = M2([S2(0, F2), S2(1, nr), S2(2, H)], li);
  var dl = { NONE: { events: 0, restrict: () => false }, X10: { events: 1, restrict: (s15) => s15.button === 4 || s15.action !== 1 ? false : (s15.ctrl = false, s15.alt = false, s15.shift = false, true) }, VT200: { events: 19, restrict: (s15) => s15.action !== 32 }, DRAG: { events: 23, restrict: (s15) => !(s15.action === 32 && s15.button === 3) }, ANY: { events: 31, restrict: (s15) => true } };
  function Ms(s15, t2) {
    let e = (s15.ctrl ? 16 : 0) | (s15.shift ? 4 : 0) | (s15.alt ? 8 : 0);
    return s15.button === 4 ? (e |= 64, e |= s15.action) : (e |= s15.button & 3, s15.button & 4 && (e |= 64), s15.button & 8 && (e |= 128), s15.action === 32 ? e |= 32 : s15.action === 0 && !t2 && (e |= 3)), e;
  }
  var Ps = String.fromCharCode;
  var fl = { DEFAULT: (s15) => {
    let t2 = [Ms(s15, false) + 32, s15.col + 32, s15.row + 32];
    return t2[0] > 255 || t2[1] > 255 || t2[2] > 255 ? "" : `\x1B[M${Ps(t2[0])}${Ps(t2[1])}${Ps(t2[2])}`;
  }, SGR: (s15) => {
    let t2 = s15.action === 0 && s15.button !== 4 ? "m" : "M";
    return `\x1B[<${Ms(s15, true)};${s15.col};${s15.row}${t2}`;
  }, SGR_PIXELS: (s15) => {
    let t2 = s15.action === 0 && s15.button !== 4 ? "m" : "M";
    return `\x1B[<${Ms(s15, true)};${s15.x};${s15.y}${t2}`;
  } };
  var ai = class extends D2 {
    constructor(e, i, r) {
      super();
      this._bufferService = e;
      this._coreService = i;
      this._optionsService = r;
      this._protocols = {};
      this._encodings = {};
      this._activeProtocol = "";
      this._activeEncoding = "";
      this._lastEvent = null;
      this._wheelPartialScroll = 0;
      this._onProtocolChange = this._register(new v2());
      this.onProtocolChange = this._onProtocolChange.event;
      for (let n of Object.keys(dl)) this.addProtocol(n, dl[n]);
      for (let n of Object.keys(fl)) this.addEncoding(n, fl[n]);
      this.reset();
    }
    addProtocol(e, i) {
      this._protocols[e] = i;
    }
    addEncoding(e, i) {
      this._encodings[e] = i;
    }
    get activeProtocol() {
      return this._activeProtocol;
    }
    get areMouseEventsActive() {
      return this._protocols[this._activeProtocol].events !== 0;
    }
    set activeProtocol(e) {
      if (!this._protocols[e]) throw new Error(`unknown protocol "${e}"`);
      this._activeProtocol = e, this._onProtocolChange.fire(this._protocols[e].events);
    }
    get activeEncoding() {
      return this._activeEncoding;
    }
    set activeEncoding(e) {
      if (!this._encodings[e]) throw new Error(`unknown encoding "${e}"`);
      this._activeEncoding = e;
    }
    reset() {
      this.activeProtocol = "NONE", this.activeEncoding = "DEFAULT", this._lastEvent = null, this._wheelPartialScroll = 0;
    }
    consumeWheelEvent(e, i, r) {
      if (e.deltaY === 0 || e.shiftKey || i === void 0 || r === void 0) return 0;
      let n = i / r, o = this._applyScrollModifier(e.deltaY, e);
      return e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? (o /= n + 0, Math.abs(e.deltaY) < 50 && (o *= 0.3), this._wheelPartialScroll += o, o = Math.floor(Math.abs(this._wheelPartialScroll)) * (this._wheelPartialScroll > 0 ? 1 : -1), this._wheelPartialScroll %= 1) : e.deltaMode === WheelEvent.DOM_DELTA_PAGE && (o *= this._bufferService.rows), o;
    }
    _applyScrollModifier(e, i) {
      return i.altKey || i.ctrlKey || i.shiftKey ? e * this._optionsService.rawOptions.fastScrollSensitivity * this._optionsService.rawOptions.scrollSensitivity : e * this._optionsService.rawOptions.scrollSensitivity;
    }
    triggerMouseEvent(e) {
      if (e.col < 0 || e.col >= this._bufferService.cols || e.row < 0 || e.row >= this._bufferService.rows || e.button === 4 && e.action === 32 || e.button === 3 && e.action !== 32 || e.button !== 4 && (e.action === 2 || e.action === 3) || (e.col++, e.row++, e.action === 32 && this._lastEvent && this._equalEvents(this._lastEvent, e, this._activeEncoding === "SGR_PIXELS")) || !this._protocols[this._activeProtocol].restrict(e)) return false;
      let i = this._encodings[this._activeEncoding](e);
      return i && (this._activeEncoding === "DEFAULT" ? this._coreService.triggerBinaryEvent(i) : this._coreService.triggerDataEvent(i, true)), this._lastEvent = e, true;
    }
    explainEvents(e) {
      return { down: !!(e & 1), up: !!(e & 2), drag: !!(e & 4), move: !!(e & 8), wheel: !!(e & 16) };
    }
    _equalEvents(e, i, r) {
      if (r) {
        if (e.x !== i.x || e.y !== i.y) return false;
      } else if (e.col !== i.col || e.row !== i.row) return false;
      return !(e.button !== i.button || e.action !== i.action || e.ctrl !== i.ctrl || e.alt !== i.alt || e.shift !== i.shift);
    }
  };
  ai = M2([S2(0, F2), S2(1, ge), S2(2, H)], ai);
  var Os = [[768, 879], [1155, 1158], [1160, 1161], [1425, 1469], [1471, 1471], [1473, 1474], [1476, 1477], [1479, 1479], [1536, 1539], [1552, 1557], [1611, 1630], [1648, 1648], [1750, 1764], [1767, 1768], [1770, 1773], [1807, 1807], [1809, 1809], [1840, 1866], [1958, 1968], [2027, 2035], [2305, 2306], [2364, 2364], [2369, 2376], [2381, 2381], [2385, 2388], [2402, 2403], [2433, 2433], [2492, 2492], [2497, 2500], [2509, 2509], [2530, 2531], [2561, 2562], [2620, 2620], [2625, 2626], [2631, 2632], [2635, 2637], [2672, 2673], [2689, 2690], [2748, 2748], [2753, 2757], [2759, 2760], [2765, 2765], [2786, 2787], [2817, 2817], [2876, 2876], [2879, 2879], [2881, 2883], [2893, 2893], [2902, 2902], [2946, 2946], [3008, 3008], [3021, 3021], [3134, 3136], [3142, 3144], [3146, 3149], [3157, 3158], [3260, 3260], [3263, 3263], [3270, 3270], [3276, 3277], [3298, 3299], [3393, 3395], [3405, 3405], [3530, 3530], [3538, 3540], [3542, 3542], [3633, 3633], [3636, 3642], [3655, 3662], [3761, 3761], [3764, 3769], [3771, 3772], [3784, 3789], [3864, 3865], [3893, 3893], [3895, 3895], [3897, 3897], [3953, 3966], [3968, 3972], [3974, 3975], [3984, 3991], [3993, 4028], [4038, 4038], [4141, 4144], [4146, 4146], [4150, 4151], [4153, 4153], [4184, 4185], [4448, 4607], [4959, 4959], [5906, 5908], [5938, 5940], [5970, 5971], [6002, 6003], [6068, 6069], [6071, 6077], [6086, 6086], [6089, 6099], [6109, 6109], [6155, 6157], [6313, 6313], [6432, 6434], [6439, 6440], [6450, 6450], [6457, 6459], [6679, 6680], [6912, 6915], [6964, 6964], [6966, 6970], [6972, 6972], [6978, 6978], [7019, 7027], [7616, 7626], [7678, 7679], [8203, 8207], [8234, 8238], [8288, 8291], [8298, 8303], [8400, 8431], [12330, 12335], [12441, 12442], [43014, 43014], [43019, 43019], [43045, 43046], [64286, 64286], [65024, 65039], [65056, 65059], [65279, 65279], [65529, 65531]];
  var ac = [[68097, 68099], [68101, 68102], [68108, 68111], [68152, 68154], [68159, 68159], [119143, 119145], [119155, 119170], [119173, 119179], [119210, 119213], [119362, 119364], [917505, 917505], [917536, 917631], [917760, 917999]];
  var se;
  function cc(s15, t2) {
    let e = 0, i = t2.length - 1, r;
    if (s15 < t2[0][0] || s15 > t2[i][1]) return false;
    for (; i >= e; ) if (r = e + i >> 1, s15 > t2[r][1]) e = r + 1;
    else if (s15 < t2[r][0]) i = r - 1;
    else return true;
    return false;
  }
  var fn = class {
    constructor() {
      this.version = "6";
      if (!se) {
        se = new Uint8Array(65536), se.fill(1), se[0] = 0, se.fill(0, 1, 32), se.fill(0, 127, 160), se.fill(2, 4352, 4448), se[9001] = 2, se[9002] = 2, se.fill(2, 11904, 42192), se[12351] = 1, se.fill(2, 44032, 55204), se.fill(2, 63744, 64256), se.fill(2, 65040, 65050), se.fill(2, 65072, 65136), se.fill(2, 65280, 65377), se.fill(2, 65504, 65511);
        for (let t2 = 0; t2 < Os.length; ++t2) se.fill(0, Os[t2][0], Os[t2][1] + 1);
      }
    }
    wcwidth(t2) {
      return t2 < 32 ? 0 : t2 < 127 ? 1 : t2 < 65536 ? se[t2] : cc(t2, ac) ? 0 : t2 >= 131072 && t2 <= 196605 || t2 >= 196608 && t2 <= 262141 ? 2 : 1;
    }
    charProperties(t2, e) {
      let i = this.wcwidth(t2), r = i === 0 && e !== 0;
      if (r) {
        let n = Ae.extractWidth(e);
        n === 0 ? r = false : n > i && (i = n);
      }
      return Ae.createPropertyValue(0, i, r);
    }
  };
  var Ae = class s13 {
    constructor() {
      this._providers = /* @__PURE__ */ Object.create(null);
      this._active = "";
      this._onChange = new v2();
      this.onChange = this._onChange.event;
      let t2 = new fn();
      this.register(t2), this._active = t2.version, this._activeProvider = t2;
    }
    static extractShouldJoin(t2) {
      return (t2 & 1) !== 0;
    }
    static extractWidth(t2) {
      return t2 >> 1 & 3;
    }
    static extractCharKind(t2) {
      return t2 >> 3;
    }
    static createPropertyValue(t2, e, i = false) {
      return (t2 & 16777215) << 3 | (e & 3) << 1 | (i ? 1 : 0);
    }
    dispose() {
      this._onChange.dispose();
    }
    get versions() {
      return Object.keys(this._providers);
    }
    get activeVersion() {
      return this._active;
    }
    set activeVersion(t2) {
      if (!this._providers[t2]) throw new Error(`unknown Unicode version "${t2}"`);
      this._active = t2, this._activeProvider = this._providers[t2], this._onChange.fire(t2);
    }
    register(t2) {
      this._providers[t2.version] = t2;
    }
    wcwidth(t2) {
      return this._activeProvider.wcwidth(t2);
    }
    getStringCellWidth(t2) {
      let e = 0, i = 0, r = t2.length;
      for (let n = 0; n < r; ++n) {
        let o = t2.charCodeAt(n);
        if (55296 <= o && o <= 56319) {
          if (++n >= r) return e + this.wcwidth(o);
          let u = t2.charCodeAt(n);
          56320 <= u && u <= 57343 ? o = (o - 55296) * 1024 + u - 56320 + 65536 : e += this.wcwidth(u);
        }
        let l = this.charProperties(o, i), a = s13.extractWidth(l);
        s13.extractShouldJoin(l) && (a -= s13.extractWidth(i)), e += a, i = l;
      }
      return e;
    }
    charProperties(t2, e) {
      return this._activeProvider.charProperties(t2, e);
    }
  };
  var pn = class {
    constructor() {
      this.glevel = 0;
      this._charsets = [];
    }
    reset() {
      this.charset = void 0, this._charsets = [], this.glevel = 0;
    }
    setgLevel(t2) {
      this.glevel = t2, this.charset = this._charsets[t2];
    }
    setgCharset(t2, e) {
      this._charsets[t2] = e, this.glevel === t2 && (this.charset = e);
    }
  };
  function Bs(s15) {
    let e = s15.buffer.lines.get(s15.buffer.ybase + s15.buffer.y - 1)?.get(s15.cols - 1), i = s15.buffer.lines.get(s15.buffer.ybase + s15.buffer.y);
    i && e && (i.isWrapped = e[3] !== 0 && e[3] !== 32);
  }
  var Vi = 2147483647;
  var uc = 256;
  var ci = class s14 {
    constructor(t2 = 32, e = 32) {
      this.maxLength = t2;
      this.maxSubParamsLength = e;
      if (e > uc) throw new Error("maxSubParamsLength must not be greater than 256");
      this.params = new Int32Array(t2), this.length = 0, this._subParams = new Int32Array(e), this._subParamsLength = 0, this._subParamsIdx = new Uint16Array(t2), this._rejectDigits = false, this._rejectSubDigits = false, this._digitIsSub = false;
    }
    static fromArray(t2) {
      let e = new s14();
      if (!t2.length) return e;
      for (let i = Array.isArray(t2[0]) ? 1 : 0; i < t2.length; ++i) {
        let r = t2[i];
        if (Array.isArray(r)) for (let n = 0; n < r.length; ++n) e.addSubParam(r[n]);
        else e.addParam(r);
      }
      return e;
    }
    clone() {
      let t2 = new s14(this.maxLength, this.maxSubParamsLength);
      return t2.params.set(this.params), t2.length = this.length, t2._subParams.set(this._subParams), t2._subParamsLength = this._subParamsLength, t2._subParamsIdx.set(this._subParamsIdx), t2._rejectDigits = this._rejectDigits, t2._rejectSubDigits = this._rejectSubDigits, t2._digitIsSub = this._digitIsSub, t2;
    }
    toArray() {
      let t2 = [];
      for (let e = 0; e < this.length; ++e) {
        t2.push(this.params[e]);
        let i = this._subParamsIdx[e] >> 8, r = this._subParamsIdx[e] & 255;
        r - i > 0 && t2.push(Array.prototype.slice.call(this._subParams, i, r));
      }
      return t2;
    }
    reset() {
      this.length = 0, this._subParamsLength = 0, this._rejectDigits = false, this._rejectSubDigits = false, this._digitIsSub = false;
    }
    addParam(t2) {
      if (this._digitIsSub = false, this.length >= this.maxLength) {
        this._rejectDigits = true;
        return;
      }
      if (t2 < -1) throw new Error("values lesser than -1 are not allowed");
      this._subParamsIdx[this.length] = this._subParamsLength << 8 | this._subParamsLength, this.params[this.length++] = t2 > Vi ? Vi : t2;
    }
    addSubParam(t2) {
      if (this._digitIsSub = true, !!this.length) {
        if (this._rejectDigits || this._subParamsLength >= this.maxSubParamsLength) {
          this._rejectSubDigits = true;
          return;
        }
        if (t2 < -1) throw new Error("values lesser than -1 are not allowed");
        this._subParams[this._subParamsLength++] = t2 > Vi ? Vi : t2, this._subParamsIdx[this.length - 1]++;
      }
    }
    hasSubParams(t2) {
      return (this._subParamsIdx[t2] & 255) - (this._subParamsIdx[t2] >> 8) > 0;
    }
    getSubParams(t2) {
      let e = this._subParamsIdx[t2] >> 8, i = this._subParamsIdx[t2] & 255;
      return i - e > 0 ? this._subParams.subarray(e, i) : null;
    }
    getSubParamsAll() {
      let t2 = {};
      for (let e = 0; e < this.length; ++e) {
        let i = this._subParamsIdx[e] >> 8, r = this._subParamsIdx[e] & 255;
        r - i > 0 && (t2[e] = this._subParams.slice(i, r));
      }
      return t2;
    }
    addDigit(t2) {
      let e;
      if (this._rejectDigits || !(e = this._digitIsSub ? this._subParamsLength : this.length) || this._digitIsSub && this._rejectSubDigits) return;
      let i = this._digitIsSub ? this._subParams : this.params, r = i[e - 1];
      i[e - 1] = ~r ? Math.min(r * 10 + t2, Vi) : t2;
    }
  };
  var qi = [];
  var mn = class {
    constructor() {
      this._state = 0;
      this._active = qi;
      this._id = -1;
      this._handlers = /* @__PURE__ */ Object.create(null);
      this._handlerFb = () => {
      };
      this._stack = { paused: false, loopPosition: 0, fallThrough: false };
    }
    registerHandler(t2, e) {
      this._handlers[t2] === void 0 && (this._handlers[t2] = []);
      let i = this._handlers[t2];
      return i.push(e), { dispose: () => {
        let r = i.indexOf(e);
        r !== -1 && i.splice(r, 1);
      } };
    }
    clearHandler(t2) {
      this._handlers[t2] && delete this._handlers[t2];
    }
    setHandlerFallback(t2) {
      this._handlerFb = t2;
    }
    dispose() {
      this._handlers = /* @__PURE__ */ Object.create(null), this._handlerFb = () => {
      }, this._active = qi;
    }
    reset() {
      if (this._state === 2) for (let t2 = this._stack.paused ? this._stack.loopPosition - 1 : this._active.length - 1; t2 >= 0; --t2) this._active[t2].end(false);
      this._stack.paused = false, this._active = qi, this._id = -1, this._state = 0;
    }
    _start() {
      if (this._active = this._handlers[this._id] || qi, !this._active.length) this._handlerFb(this._id, "START");
      else for (let t2 = this._active.length - 1; t2 >= 0; t2--) this._active[t2].start();
    }
    _put(t2, e, i) {
      if (!this._active.length) this._handlerFb(this._id, "PUT", It(t2, e, i));
      else for (let r = this._active.length - 1; r >= 0; r--) this._active[r].put(t2, e, i);
    }
    start() {
      this.reset(), this._state = 1;
    }
    put(t2, e, i) {
      if (this._state !== 3) {
        if (this._state === 1) for (; e < i; ) {
          let r = t2[e++];
          if (r === 59) {
            this._state = 2, this._start();
            break;
          }
          if (r < 48 || 57 < r) {
            this._state = 3;
            return;
          }
          this._id === -1 && (this._id = 0), this._id = this._id * 10 + r - 48;
        }
        this._state === 2 && i - e > 0 && this._put(t2, e, i);
      }
    }
    end(t2, e = true) {
      if (this._state !== 0) {
        if (this._state !== 3) if (this._state === 1 && this._start(), !this._active.length) this._handlerFb(this._id, "END", t2);
        else {
          let i = false, r = this._active.length - 1, n = false;
          if (this._stack.paused && (r = this._stack.loopPosition - 1, i = e, n = this._stack.fallThrough, this._stack.paused = false), !n && i === false) {
            for (; r >= 0 && (i = this._active[r].end(t2), i !== true); r--) if (i instanceof Promise) return this._stack.paused = true, this._stack.loopPosition = r, this._stack.fallThrough = false, i;
            r--;
          }
          for (; r >= 0; r--) if (i = this._active[r].end(false), i instanceof Promise) return this._stack.paused = true, this._stack.loopPosition = r, this._stack.fallThrough = true, i;
        }
        this._active = qi, this._id = -1, this._state = 0;
      }
    }
  };
  var pe = class {
    constructor(t2) {
      this._handler = t2;
      this._data = "";
      this._hitLimit = false;
    }
    start() {
      this._data = "", this._hitLimit = false;
    }
    put(t2, e, i) {
      this._hitLimit || (this._data += It(t2, e, i), this._data.length > 1e7 && (this._data = "", this._hitLimit = true));
    }
    end(t2) {
      let e = false;
      if (this._hitLimit) e = false;
      else if (t2 && (e = this._handler(this._data), e instanceof Promise)) return e.then((i) => (this._data = "", this._hitLimit = false, i));
      return this._data = "", this._hitLimit = false, e;
    }
  };
  var Yi = [];
  var _n = class {
    constructor() {
      this._handlers = /* @__PURE__ */ Object.create(null);
      this._active = Yi;
      this._ident = 0;
      this._handlerFb = () => {
      };
      this._stack = { paused: false, loopPosition: 0, fallThrough: false };
    }
    dispose() {
      this._handlers = /* @__PURE__ */ Object.create(null), this._handlerFb = () => {
      }, this._active = Yi;
    }
    registerHandler(t2, e) {
      this._handlers[t2] === void 0 && (this._handlers[t2] = []);
      let i = this._handlers[t2];
      return i.push(e), { dispose: () => {
        let r = i.indexOf(e);
        r !== -1 && i.splice(r, 1);
      } };
    }
    clearHandler(t2) {
      this._handlers[t2] && delete this._handlers[t2];
    }
    setHandlerFallback(t2) {
      this._handlerFb = t2;
    }
    reset() {
      if (this._active.length) for (let t2 = this._stack.paused ? this._stack.loopPosition - 1 : this._active.length - 1; t2 >= 0; --t2) this._active[t2].unhook(false);
      this._stack.paused = false, this._active = Yi, this._ident = 0;
    }
    hook(t2, e) {
      if (this.reset(), this._ident = t2, this._active = this._handlers[t2] || Yi, !this._active.length) this._handlerFb(this._ident, "HOOK", e);
      else for (let i = this._active.length - 1; i >= 0; i--) this._active[i].hook(e);
    }
    put(t2, e, i) {
      if (!this._active.length) this._handlerFb(this._ident, "PUT", It(t2, e, i));
      else for (let r = this._active.length - 1; r >= 0; r--) this._active[r].put(t2, e, i);
    }
    unhook(t2, e = true) {
      if (!this._active.length) this._handlerFb(this._ident, "UNHOOK", t2);
      else {
        let i = false, r = this._active.length - 1, n = false;
        if (this._stack.paused && (r = this._stack.loopPosition - 1, i = e, n = this._stack.fallThrough, this._stack.paused = false), !n && i === false) {
          for (; r >= 0 && (i = this._active[r].unhook(t2), i !== true); r--) if (i instanceof Promise) return this._stack.paused = true, this._stack.loopPosition = r, this._stack.fallThrough = false, i;
          r--;
        }
        for (; r >= 0; r--) if (i = this._active[r].unhook(false), i instanceof Promise) return this._stack.paused = true, this._stack.loopPosition = r, this._stack.fallThrough = true, i;
      }
      this._active = Yi, this._ident = 0;
    }
  };
  var ji = new ci();
  ji.addParam(0);
  var Xi = class {
    constructor(t2) {
      this._handler = t2;
      this._data = "";
      this._params = ji;
      this._hitLimit = false;
    }
    hook(t2) {
      this._params = t2.length > 1 || t2.params[0] ? t2.clone() : ji, this._data = "", this._hitLimit = false;
    }
    put(t2, e, i) {
      this._hitLimit || (this._data += It(t2, e, i), this._data.length > 1e7 && (this._data = "", this._hitLimit = true));
    }
    unhook(t2) {
      let e = false;
      if (this._hitLimit) e = false;
      else if (t2 && (e = this._handler(this._data, this._params), e instanceof Promise)) return e.then((i) => (this._params = ji, this._data = "", this._hitLimit = false, i));
      return this._params = ji, this._data = "", this._hitLimit = false, e;
    }
  };
  var Fs = class {
    constructor(t2) {
      this.table = new Uint8Array(t2);
    }
    setDefault(t2, e) {
      this.table.fill(t2 << 4 | e);
    }
    add(t2, e, i, r) {
      this.table[e << 8 | t2] = i << 4 | r;
    }
    addMany(t2, e, i, r) {
      for (let n = 0; n < t2.length; n++) this.table[e << 8 | t2[n]] = i << 4 | r;
    }
  };
  var ke = 160;
  var hc = (function() {
    let s15 = new Fs(4095), e = Array.apply(null, Array(256)).map((a, u) => u), i = (a, u) => e.slice(a, u), r = i(32, 127), n = i(0, 24);
    n.push(25), n.push.apply(n, i(28, 32));
    let o = i(0, 14), l;
    s15.setDefault(1, 0), s15.addMany(r, 0, 2, 0);
    for (l in o) s15.addMany([24, 26, 153, 154], l, 3, 0), s15.addMany(i(128, 144), l, 3, 0), s15.addMany(i(144, 152), l, 3, 0), s15.add(156, l, 0, 0), s15.add(27, l, 11, 1), s15.add(157, l, 4, 8), s15.addMany([152, 158, 159], l, 0, 7), s15.add(155, l, 11, 3), s15.add(144, l, 11, 9);
    return s15.addMany(n, 0, 3, 0), s15.addMany(n, 1, 3, 1), s15.add(127, 1, 0, 1), s15.addMany(n, 8, 0, 8), s15.addMany(n, 3, 3, 3), s15.add(127, 3, 0, 3), s15.addMany(n, 4, 3, 4), s15.add(127, 4, 0, 4), s15.addMany(n, 6, 3, 6), s15.addMany(n, 5, 3, 5), s15.add(127, 5, 0, 5), s15.addMany(n, 2, 3, 2), s15.add(127, 2, 0, 2), s15.add(93, 1, 4, 8), s15.addMany(r, 8, 5, 8), s15.add(127, 8, 5, 8), s15.addMany([156, 27, 24, 26, 7], 8, 6, 0), s15.addMany(i(28, 32), 8, 0, 8), s15.addMany([88, 94, 95], 1, 0, 7), s15.addMany(r, 7, 0, 7), s15.addMany(n, 7, 0, 7), s15.add(156, 7, 0, 0), s15.add(127, 7, 0, 7), s15.add(91, 1, 11, 3), s15.addMany(i(64, 127), 3, 7, 0), s15.addMany(i(48, 60), 3, 8, 4), s15.addMany([60, 61, 62, 63], 3, 9, 4), s15.addMany(i(48, 60), 4, 8, 4), s15.addMany(i(64, 127), 4, 7, 0), s15.addMany([60, 61, 62, 63], 4, 0, 6), s15.addMany(i(32, 64), 6, 0, 6), s15.add(127, 6, 0, 6), s15.addMany(i(64, 127), 6, 0, 0), s15.addMany(i(32, 48), 3, 9, 5), s15.addMany(i(32, 48), 5, 9, 5), s15.addMany(i(48, 64), 5, 0, 6), s15.addMany(i(64, 127), 5, 7, 0), s15.addMany(i(32, 48), 4, 9, 5), s15.addMany(i(32, 48), 1, 9, 2), s15.addMany(i(32, 48), 2, 9, 2), s15.addMany(i(48, 127), 2, 10, 0), s15.addMany(i(48, 80), 1, 10, 0), s15.addMany(i(81, 88), 1, 10, 0), s15.addMany([89, 90, 92], 1, 10, 0), s15.addMany(i(96, 127), 1, 10, 0), s15.add(80, 1, 11, 9), s15.addMany(n, 9, 0, 9), s15.add(127, 9, 0, 9), s15.addMany(i(28, 32), 9, 0, 9), s15.addMany(i(32, 48), 9, 9, 12), s15.addMany(i(48, 60), 9, 8, 10), s15.addMany([60, 61, 62, 63], 9, 9, 10), s15.addMany(n, 11, 0, 11), s15.addMany(i(32, 128), 11, 0, 11), s15.addMany(i(28, 32), 11, 0, 11), s15.addMany(n, 10, 0, 10), s15.add(127, 10, 0, 10), s15.addMany(i(28, 32), 10, 0, 10), s15.addMany(i(48, 60), 10, 8, 10), s15.addMany([60, 61, 62, 63], 10, 0, 11), s15.addMany(i(32, 48), 10, 9, 12), s15.addMany(n, 12, 0, 12), s15.add(127, 12, 0, 12), s15.addMany(i(28, 32), 12, 0, 12), s15.addMany(i(32, 48), 12, 9, 12), s15.addMany(i(48, 64), 12, 0, 11), s15.addMany(i(64, 127), 12, 12, 13), s15.addMany(i(64, 127), 10, 12, 13), s15.addMany(i(64, 127), 9, 12, 13), s15.addMany(n, 13, 13, 13), s15.addMany(r, 13, 13, 13), s15.add(127, 13, 0, 13), s15.addMany([27, 156, 24, 26], 13, 14, 0), s15.add(ke, 0, 2, 0), s15.add(ke, 8, 5, 8), s15.add(ke, 6, 0, 6), s15.add(ke, 11, 0, 11), s15.add(ke, 13, 13, 13), s15;
  })();
  var bn = class extends D2 {
    constructor(e = hc) {
      super();
      this._transitions = e;
      this._parseStack = { state: 0, handlers: [], handlerPos: 0, transition: 0, chunkPos: 0 };
      this.initialState = 0, this.currentState = this.initialState, this._params = new ci(), this._params.addParam(0), this._collect = 0, this.precedingJoinState = 0, this._printHandlerFb = (i, r, n) => {
      }, this._executeHandlerFb = (i) => {
      }, this._csiHandlerFb = (i, r) => {
      }, this._escHandlerFb = (i) => {
      }, this._errorHandlerFb = (i) => i, this._printHandler = this._printHandlerFb, this._executeHandlers = /* @__PURE__ */ Object.create(null), this._csiHandlers = /* @__PURE__ */ Object.create(null), this._escHandlers = /* @__PURE__ */ Object.create(null), this._register(C(() => {
        this._csiHandlers = /* @__PURE__ */ Object.create(null), this._executeHandlers = /* @__PURE__ */ Object.create(null), this._escHandlers = /* @__PURE__ */ Object.create(null);
      })), this._oscParser = this._register(new mn()), this._dcsParser = this._register(new _n()), this._errorHandler = this._errorHandlerFb, this.registerEscHandler({ final: "\\" }, () => true);
    }
    _identifier(e, i = [64, 126]) {
      let r = 0;
      if (e.prefix) {
        if (e.prefix.length > 1) throw new Error("only one byte as prefix supported");
        if (r = e.prefix.charCodeAt(0), r && 60 > r || r > 63) throw new Error("prefix must be in range 0x3c .. 0x3f");
      }
      if (e.intermediates) {
        if (e.intermediates.length > 2) throw new Error("only two bytes as intermediates are supported");
        for (let o = 0; o < e.intermediates.length; ++o) {
          let l = e.intermediates.charCodeAt(o);
          if (32 > l || l > 47) throw new Error("intermediate must be in range 0x20 .. 0x2f");
          r <<= 8, r |= l;
        }
      }
      if (e.final.length !== 1) throw new Error("final must be a single byte");
      let n = e.final.charCodeAt(0);
      if (i[0] > n || n > i[1]) throw new Error(`final must be in range ${i[0]} .. ${i[1]}`);
      return r <<= 8, r |= n, r;
    }
    identToString(e) {
      let i = [];
      for (; e; ) i.push(String.fromCharCode(e & 255)), e >>= 8;
      return i.reverse().join("");
    }
    setPrintHandler(e) {
      this._printHandler = e;
    }
    clearPrintHandler() {
      this._printHandler = this._printHandlerFb;
    }
    registerEscHandler(e, i) {
      let r = this._identifier(e, [48, 126]);
      this._escHandlers[r] === void 0 && (this._escHandlers[r] = []);
      let n = this._escHandlers[r];
      return n.push(i), { dispose: () => {
        let o = n.indexOf(i);
        o !== -1 && n.splice(o, 1);
      } };
    }
    clearEscHandler(e) {
      this._escHandlers[this._identifier(e, [48, 126])] && delete this._escHandlers[this._identifier(e, [48, 126])];
    }
    setEscHandlerFallback(e) {
      this._escHandlerFb = e;
    }
    setExecuteHandler(e, i) {
      this._executeHandlers[e.charCodeAt(0)] = i;
    }
    clearExecuteHandler(e) {
      this._executeHandlers[e.charCodeAt(0)] && delete this._executeHandlers[e.charCodeAt(0)];
    }
    setExecuteHandlerFallback(e) {
      this._executeHandlerFb = e;
    }
    registerCsiHandler(e, i) {
      let r = this._identifier(e);
      this._csiHandlers[r] === void 0 && (this._csiHandlers[r] = []);
      let n = this._csiHandlers[r];
      return n.push(i), { dispose: () => {
        let o = n.indexOf(i);
        o !== -1 && n.splice(o, 1);
      } };
    }
    clearCsiHandler(e) {
      this._csiHandlers[this._identifier(e)] && delete this._csiHandlers[this._identifier(e)];
    }
    setCsiHandlerFallback(e) {
      this._csiHandlerFb = e;
    }
    registerDcsHandler(e, i) {
      return this._dcsParser.registerHandler(this._identifier(e), i);
    }
    clearDcsHandler(e) {
      this._dcsParser.clearHandler(this._identifier(e));
    }
    setDcsHandlerFallback(e) {
      this._dcsParser.setHandlerFallback(e);
    }
    registerOscHandler(e, i) {
      return this._oscParser.registerHandler(e, i);
    }
    clearOscHandler(e) {
      this._oscParser.clearHandler(e);
    }
    setOscHandlerFallback(e) {
      this._oscParser.setHandlerFallback(e);
    }
    setErrorHandler(e) {
      this._errorHandler = e;
    }
    clearErrorHandler() {
      this._errorHandler = this._errorHandlerFb;
    }
    reset() {
      this.currentState = this.initialState, this._oscParser.reset(), this._dcsParser.reset(), this._params.reset(), this._params.addParam(0), this._collect = 0, this.precedingJoinState = 0, this._parseStack.state !== 0 && (this._parseStack.state = 2, this._parseStack.handlers = []);
    }
    _preserveStack(e, i, r, n, o) {
      this._parseStack.state = e, this._parseStack.handlers = i, this._parseStack.handlerPos = r, this._parseStack.transition = n, this._parseStack.chunkPos = o;
    }
    parse(e, i, r) {
      let n = 0, o = 0, l = 0, a;
      if (this._parseStack.state) if (this._parseStack.state === 2) this._parseStack.state = 0, l = this._parseStack.chunkPos + 1;
      else {
        if (r === void 0 || this._parseStack.state === 1) throw this._parseStack.state = 1, new Error("improper continuation due to previous async handler, giving up parsing");
        let u = this._parseStack.handlers, h2 = this._parseStack.handlerPos - 1;
        switch (this._parseStack.state) {
          case 3:
            if (r === false && h2 > -1) {
              for (; h2 >= 0 && (a = u[h2](this._params), a !== true); h2--) if (a instanceof Promise) return this._parseStack.handlerPos = h2, a;
            }
            this._parseStack.handlers = [];
            break;
          case 4:
            if (r === false && h2 > -1) {
              for (; h2 >= 0 && (a = u[h2](), a !== true); h2--) if (a instanceof Promise) return this._parseStack.handlerPos = h2, a;
            }
            this._parseStack.handlers = [];
            break;
          case 6:
            if (n = e[this._parseStack.chunkPos], a = this._dcsParser.unhook(n !== 24 && n !== 26, r), a) return a;
            n === 27 && (this._parseStack.transition |= 1), this._params.reset(), this._params.addParam(0), this._collect = 0;
            break;
          case 5:
            if (n = e[this._parseStack.chunkPos], a = this._oscParser.end(n !== 24 && n !== 26, r), a) return a;
            n === 27 && (this._parseStack.transition |= 1), this._params.reset(), this._params.addParam(0), this._collect = 0;
            break;
        }
        this._parseStack.state = 0, l = this._parseStack.chunkPos + 1, this.precedingJoinState = 0, this.currentState = this._parseStack.transition & 15;
      }
      for (let u = l; u < i; ++u) {
        switch (n = e[u], o = this._transitions.table[this.currentState << 8 | (n < 160 ? n : ke)], o >> 4) {
          case 2:
            for (let m2 = u + 1; ; ++m2) {
              if (m2 >= i || (n = e[m2]) < 32 || n > 126 && n < ke) {
                this._printHandler(e, u, m2), u = m2 - 1;
                break;
              }
              if (++m2 >= i || (n = e[m2]) < 32 || n > 126 && n < ke) {
                this._printHandler(e, u, m2), u = m2 - 1;
                break;
              }
              if (++m2 >= i || (n = e[m2]) < 32 || n > 126 && n < ke) {
                this._printHandler(e, u, m2), u = m2 - 1;
                break;
              }
              if (++m2 >= i || (n = e[m2]) < 32 || n > 126 && n < ke) {
                this._printHandler(e, u, m2), u = m2 - 1;
                break;
              }
            }
            break;
          case 3:
            this._executeHandlers[n] ? this._executeHandlers[n]() : this._executeHandlerFb(n), this.precedingJoinState = 0;
            break;
          case 0:
            break;
          case 1:
            if (this._errorHandler({ position: u, code: n, currentState: this.currentState, collect: this._collect, params: this._params, abort: false }).abort) return;
            break;
          case 7:
            let c = this._csiHandlers[this._collect << 8 | n], d = c ? c.length - 1 : -1;
            for (; d >= 0 && (a = c[d](this._params), a !== true); d--) if (a instanceof Promise) return this._preserveStack(3, c, d, o, u), a;
            d < 0 && this._csiHandlerFb(this._collect << 8 | n, this._params), this.precedingJoinState = 0;
            break;
          case 8:
            do
              switch (n) {
                case 59:
                  this._params.addParam(0);
                  break;
                case 58:
                  this._params.addSubParam(-1);
                  break;
                default:
                  this._params.addDigit(n - 48);
              }
            while (++u < i && (n = e[u]) > 47 && n < 60);
            u--;
            break;
          case 9:
            this._collect <<= 8, this._collect |= n;
            break;
          case 10:
            let _2 = this._escHandlers[this._collect << 8 | n], p2 = _2 ? _2.length - 1 : -1;
            for (; p2 >= 0 && (a = _2[p2](), a !== true); p2--) if (a instanceof Promise) return this._preserveStack(4, _2, p2, o, u), a;
            p2 < 0 && this._escHandlerFb(this._collect << 8 | n), this.precedingJoinState = 0;
            break;
          case 11:
            this._params.reset(), this._params.addParam(0), this._collect = 0;
            break;
          case 12:
            this._dcsParser.hook(this._collect << 8 | n, this._params);
            break;
          case 13:
            for (let m2 = u + 1; ; ++m2) if (m2 >= i || (n = e[m2]) === 24 || n === 26 || n === 27 || n > 127 && n < ke) {
              this._dcsParser.put(e, u, m2), u = m2 - 1;
              break;
            }
            break;
          case 14:
            if (a = this._dcsParser.unhook(n !== 24 && n !== 26), a) return this._preserveStack(6, [], 0, o, u), a;
            n === 27 && (o |= 1), this._params.reset(), this._params.addParam(0), this._collect = 0, this.precedingJoinState = 0;
            break;
          case 4:
            this._oscParser.start();
            break;
          case 5:
            for (let m2 = u + 1; ; m2++) if (m2 >= i || (n = e[m2]) < 32 || n > 127 && n < ke) {
              this._oscParser.put(e, u, m2), u = m2 - 1;
              break;
            }
            break;
          case 6:
            if (a = this._oscParser.end(n !== 24 && n !== 26), a) return this._preserveStack(5, [], 0, o, u), a;
            n === 27 && (o |= 1), this._params.reset(), this._params.addParam(0), this._collect = 0, this.precedingJoinState = 0;
            break;
        }
        this.currentState = o & 15;
      }
    }
  };
  var dc = /^([\da-f])\/([\da-f])\/([\da-f])$|^([\da-f]{2})\/([\da-f]{2})\/([\da-f]{2})$|^([\da-f]{3})\/([\da-f]{3})\/([\da-f]{3})$|^([\da-f]{4})\/([\da-f]{4})\/([\da-f]{4})$/;
  var fc = /^[\da-f]+$/;
  function Ws(s15) {
    if (!s15) return;
    let t2 = s15.toLowerCase();
    if (t2.indexOf("rgb:") === 0) {
      t2 = t2.slice(4);
      let e = dc.exec(t2);
      if (e) {
        let i = e[1] ? 15 : e[4] ? 255 : e[7] ? 4095 : 65535;
        return [Math.round(parseInt(e[1] || e[4] || e[7] || e[10], 16) / i * 255), Math.round(parseInt(e[2] || e[5] || e[8] || e[11], 16) / i * 255), Math.round(parseInt(e[3] || e[6] || e[9] || e[12], 16) / i * 255)];
      }
    } else if (t2.indexOf("#") === 0 && (t2 = t2.slice(1), fc.exec(t2) && [3, 6, 9, 12].includes(t2.length))) {
      let e = t2.length / 3, i = [0, 0, 0];
      for (let r = 0; r < 3; ++r) {
        let n = parseInt(t2.slice(e * r, e * r + e), 16);
        i[r] = e === 1 ? n << 4 : e === 2 ? n : e === 3 ? n >> 4 : n >> 8;
      }
      return i;
    }
  }
  function Hs(s15, t2) {
    let e = s15.toString(16), i = e.length < 2 ? "0" + e : e;
    switch (t2) {
      case 4:
        return e[0];
      case 8:
        return i;
      case 12:
        return (i + i).slice(0, 3);
      default:
        return i + i;
    }
  }
  function ml(s15, t2 = 16) {
    let [e, i, r] = s15;
    return `rgb:${Hs(e, t2)}/${Hs(i, t2)}/${Hs(r, t2)}`;
  }
  var mc = { "(": 0, ")": 1, "*": 2, "+": 3, "-": 1, ".": 2 };
  var ut = 131072;
  var _l = 10;
  function bl(s15, t2) {
    if (s15 > 24) return t2.setWinLines || false;
    switch (s15) {
      case 1:
        return !!t2.restoreWin;
      case 2:
        return !!t2.minimizeWin;
      case 3:
        return !!t2.setWinPosition;
      case 4:
        return !!t2.setWinSizePixels;
      case 5:
        return !!t2.raiseWin;
      case 6:
        return !!t2.lowerWin;
      case 7:
        return !!t2.refreshWin;
      case 8:
        return !!t2.setWinSizeChars;
      case 9:
        return !!t2.maximizeWin;
      case 10:
        return !!t2.fullscreenWin;
      case 11:
        return !!t2.getWinState;
      case 13:
        return !!t2.getWinPosition;
      case 14:
        return !!t2.getWinSizePixels;
      case 15:
        return !!t2.getScreenSizePixels;
      case 16:
        return !!t2.getCellSizePixels;
      case 18:
        return !!t2.getWinSizeChars;
      case 19:
        return !!t2.getScreenSizeChars;
      case 20:
        return !!t2.getIconTitle;
      case 21:
        return !!t2.getWinTitle;
      case 22:
        return !!t2.pushTitle;
      case 23:
        return !!t2.popTitle;
      case 24:
        return !!t2.setWinLines;
    }
    return false;
  }
  var vl = 5e3;
  var gl = 0;
  var vn = class extends D2 {
    constructor(e, i, r, n, o, l, a, u, h2 = new bn()) {
      super();
      this._bufferService = e;
      this._charsetService = i;
      this._coreService = r;
      this._logService = n;
      this._optionsService = o;
      this._oscLinkService = l;
      this._coreMouseService = a;
      this._unicodeService = u;
      this._parser = h2;
      this._parseBuffer = new Uint32Array(4096);
      this._stringDecoder = new er();
      this._utf8Decoder = new tr();
      this._windowTitle = "";
      this._iconName = "";
      this._windowTitleStack = [];
      this._iconNameStack = [];
      this._curAttrData = X.clone();
      this._eraseAttrDataInternal = X.clone();
      this._onRequestBell = this._register(new v2());
      this.onRequestBell = this._onRequestBell.event;
      this._onRequestRefreshRows = this._register(new v2());
      this.onRequestRefreshRows = this._onRequestRefreshRows.event;
      this._onRequestReset = this._register(new v2());
      this.onRequestReset = this._onRequestReset.event;
      this._onRequestSendFocus = this._register(new v2());
      this.onRequestSendFocus = this._onRequestSendFocus.event;
      this._onRequestSyncScrollBar = this._register(new v2());
      this.onRequestSyncScrollBar = this._onRequestSyncScrollBar.event;
      this._onRequestWindowsOptionsReport = this._register(new v2());
      this.onRequestWindowsOptionsReport = this._onRequestWindowsOptionsReport.event;
      this._onA11yChar = this._register(new v2());
      this.onA11yChar = this._onA11yChar.event;
      this._onA11yTab = this._register(new v2());
      this.onA11yTab = this._onA11yTab.event;
      this._onCursorMove = this._register(new v2());
      this.onCursorMove = this._onCursorMove.event;
      this._onLineFeed = this._register(new v2());
      this.onLineFeed = this._onLineFeed.event;
      this._onScroll = this._register(new v2());
      this.onScroll = this._onScroll.event;
      this._onTitleChange = this._register(new v2());
      this.onTitleChange = this._onTitleChange.event;
      this._onColor = this._register(new v2());
      this.onColor = this._onColor.event;
      this._parseStack = { paused: false, cursorStartX: 0, cursorStartY: 0, decodedLength: 0, position: 0 };
      this._specialColors = [256, 257, 258];
      this._register(this._parser), this._dirtyRowTracker = new Zi(this._bufferService), this._activeBuffer = this._bufferService.buffer, this._register(this._bufferService.buffers.onBufferActivate((c) => this._activeBuffer = c.activeBuffer)), this._parser.setCsiHandlerFallback((c, d) => {
        this._logService.debug("Unknown CSI code: ", { identifier: this._parser.identToString(c), params: d.toArray() });
      }), this._parser.setEscHandlerFallback((c) => {
        this._logService.debug("Unknown ESC code: ", { identifier: this._parser.identToString(c) });
      }), this._parser.setExecuteHandlerFallback((c) => {
        this._logService.debug("Unknown EXECUTE code: ", { code: c });
      }), this._parser.setOscHandlerFallback((c, d, _2) => {
        this._logService.debug("Unknown OSC code: ", { identifier: c, action: d, data: _2 });
      }), this._parser.setDcsHandlerFallback((c, d, _2) => {
        d === "HOOK" && (_2 = _2.toArray()), this._logService.debug("Unknown DCS code: ", { identifier: this._parser.identToString(c), action: d, payload: _2 });
      }), this._parser.setPrintHandler((c, d, _2) => this.print(c, d, _2)), this._parser.registerCsiHandler({ final: "@" }, (c) => this.insertChars(c)), this._parser.registerCsiHandler({ intermediates: " ", final: "@" }, (c) => this.scrollLeft(c)), this._parser.registerCsiHandler({ final: "A" }, (c) => this.cursorUp(c)), this._parser.registerCsiHandler({ intermediates: " ", final: "A" }, (c) => this.scrollRight(c)), this._parser.registerCsiHandler({ final: "B" }, (c) => this.cursorDown(c)), this._parser.registerCsiHandler({ final: "C" }, (c) => this.cursorForward(c)), this._parser.registerCsiHandler({ final: "D" }, (c) => this.cursorBackward(c)), this._parser.registerCsiHandler({ final: "E" }, (c) => this.cursorNextLine(c)), this._parser.registerCsiHandler({ final: "F" }, (c) => this.cursorPrecedingLine(c)), this._parser.registerCsiHandler({ final: "G" }, (c) => this.cursorCharAbsolute(c)), this._parser.registerCsiHandler({ final: "H" }, (c) => this.cursorPosition(c)), this._parser.registerCsiHandler({ final: "I" }, (c) => this.cursorForwardTab(c)), this._parser.registerCsiHandler({ final: "J" }, (c) => this.eraseInDisplay(c, false)), this._parser.registerCsiHandler({ prefix: "?", final: "J" }, (c) => this.eraseInDisplay(c, true)), this._parser.registerCsiHandler({ final: "K" }, (c) => this.eraseInLine(c, false)), this._parser.registerCsiHandler({ prefix: "?", final: "K" }, (c) => this.eraseInLine(c, true)), this._parser.registerCsiHandler({ final: "L" }, (c) => this.insertLines(c)), this._parser.registerCsiHandler({ final: "M" }, (c) => this.deleteLines(c)), this._parser.registerCsiHandler({ final: "P" }, (c) => this.deleteChars(c)), this._parser.registerCsiHandler({ final: "S" }, (c) => this.scrollUp(c)), this._parser.registerCsiHandler({ final: "T" }, (c) => this.scrollDown(c)), this._parser.registerCsiHandler({ final: "X" }, (c) => this.eraseChars(c)), this._parser.registerCsiHandler({ final: "Z" }, (c) => this.cursorBackwardTab(c)), this._parser.registerCsiHandler({ final: "`" }, (c) => this.charPosAbsolute(c)), this._parser.registerCsiHandler({ final: "a" }, (c) => this.hPositionRelative(c)), this._parser.registerCsiHandler({ final: "b" }, (c) => this.repeatPrecedingCharacter(c)), this._parser.registerCsiHandler({ final: "c" }, (c) => this.sendDeviceAttributesPrimary(c)), this._parser.registerCsiHandler({ prefix: ">", final: "c" }, (c) => this.sendDeviceAttributesSecondary(c)), this._parser.registerCsiHandler({ final: "d" }, (c) => this.linePosAbsolute(c)), this._parser.registerCsiHandler({ final: "e" }, (c) => this.vPositionRelative(c)), this._parser.registerCsiHandler({ final: "f" }, (c) => this.hVPosition(c)), this._parser.registerCsiHandler({ final: "g" }, (c) => this.tabClear(c)), this._parser.registerCsiHandler({ final: "h" }, (c) => this.setMode(c)), this._parser.registerCsiHandler({ prefix: "?", final: "h" }, (c) => this.setModePrivate(c)), this._parser.registerCsiHandler({ final: "l" }, (c) => this.resetMode(c)), this._parser.registerCsiHandler({ prefix: "?", final: "l" }, (c) => this.resetModePrivate(c)), this._parser.registerCsiHandler({ final: "m" }, (c) => this.charAttributes(c)), this._parser.registerCsiHandler({ final: "n" }, (c) => this.deviceStatus(c)), this._parser.registerCsiHandler({ prefix: "?", final: "n" }, (c) => this.deviceStatusPrivate(c)), this._parser.registerCsiHandler({ intermediates: "!", final: "p" }, (c) => this.softReset(c)), this._parser.registerCsiHandler({ intermediates: " ", final: "q" }, (c) => this.setCursorStyle(c)), this._parser.registerCsiHandler({ final: "r" }, (c) => this.setScrollRegion(c)), this._parser.registerCsiHandler({ final: "s" }, (c) => this.saveCursor(c)), this._parser.registerCsiHandler({ final: "t" }, (c) => this.windowOptions(c)), this._parser.registerCsiHandler({ final: "u" }, (c) => this.restoreCursor(c)), this._parser.registerCsiHandler({ intermediates: "'", final: "}" }, (c) => this.insertColumns(c)), this._parser.registerCsiHandler({ intermediates: "'", final: "~" }, (c) => this.deleteColumns(c)), this._parser.registerCsiHandler({ intermediates: '"', final: "q" }, (c) => this.selectProtected(c)), this._parser.registerCsiHandler({ intermediates: "$", final: "p" }, (c) => this.requestMode(c, true)), this._parser.registerCsiHandler({ prefix: "?", intermediates: "$", final: "p" }, (c) => this.requestMode(c, false)), this._parser.setExecuteHandler(b2.BEL, () => this.bell()), this._parser.setExecuteHandler(b2.LF, () => this.lineFeed()), this._parser.setExecuteHandler(b2.VT, () => this.lineFeed()), this._parser.setExecuteHandler(b2.FF, () => this.lineFeed()), this._parser.setExecuteHandler(b2.CR, () => this.carriageReturn()), this._parser.setExecuteHandler(b2.BS, () => this.backspace()), this._parser.setExecuteHandler(b2.HT, () => this.tab()), this._parser.setExecuteHandler(b2.SO, () => this.shiftOut()), this._parser.setExecuteHandler(b2.SI, () => this.shiftIn()), this._parser.setExecuteHandler(Ai.IND, () => this.index()), this._parser.setExecuteHandler(Ai.NEL, () => this.nextLine()), this._parser.setExecuteHandler(Ai.HTS, () => this.tabSet()), this._parser.registerOscHandler(0, new pe((c) => (this.setTitle(c), this.setIconName(c), true))), this._parser.registerOscHandler(1, new pe((c) => this.setIconName(c))), this._parser.registerOscHandler(2, new pe((c) => this.setTitle(c))), this._parser.registerOscHandler(4, new pe((c) => this.setOrReportIndexedColor(c))), this._parser.registerOscHandler(8, new pe((c) => this.setHyperlink(c))), this._parser.registerOscHandler(10, new pe((c) => this.setOrReportFgColor(c))), this._parser.registerOscHandler(11, new pe((c) => this.setOrReportBgColor(c))), this._parser.registerOscHandler(12, new pe((c) => this.setOrReportCursorColor(c))), this._parser.registerOscHandler(104, new pe((c) => this.restoreIndexedColor(c))), this._parser.registerOscHandler(110, new pe((c) => this.restoreFgColor(c))), this._parser.registerOscHandler(111, new pe((c) => this.restoreBgColor(c))), this._parser.registerOscHandler(112, new pe((c) => this.restoreCursorColor(c))), this._parser.registerEscHandler({ final: "7" }, () => this.saveCursor()), this._parser.registerEscHandler({ final: "8" }, () => this.restoreCursor()), this._parser.registerEscHandler({ final: "D" }, () => this.index()), this._parser.registerEscHandler({ final: "E" }, () => this.nextLine()), this._parser.registerEscHandler({ final: "H" }, () => this.tabSet()), this._parser.registerEscHandler({ final: "M" }, () => this.reverseIndex()), this._parser.registerEscHandler({ final: "=" }, () => this.keypadApplicationMode()), this._parser.registerEscHandler({ final: ">" }, () => this.keypadNumericMode()), this._parser.registerEscHandler({ final: "c" }, () => this.fullReset()), this._parser.registerEscHandler({ final: "n" }, () => this.setgLevel(2)), this._parser.registerEscHandler({ final: "o" }, () => this.setgLevel(3)), this._parser.registerEscHandler({ final: "|" }, () => this.setgLevel(3)), this._parser.registerEscHandler({ final: "}" }, () => this.setgLevel(2)), this._parser.registerEscHandler({ final: "~" }, () => this.setgLevel(1)), this._parser.registerEscHandler({ intermediates: "%", final: "@" }, () => this.selectDefaultCharset()), this._parser.registerEscHandler({ intermediates: "%", final: "G" }, () => this.selectDefaultCharset());
      for (let c in ne) this._parser.registerEscHandler({ intermediates: "(", final: c }, () => this.selectCharset("(" + c)), this._parser.registerEscHandler({ intermediates: ")", final: c }, () => this.selectCharset(")" + c)), this._parser.registerEscHandler({ intermediates: "*", final: c }, () => this.selectCharset("*" + c)), this._parser.registerEscHandler({ intermediates: "+", final: c }, () => this.selectCharset("+" + c)), this._parser.registerEscHandler({ intermediates: "-", final: c }, () => this.selectCharset("-" + c)), this._parser.registerEscHandler({ intermediates: ".", final: c }, () => this.selectCharset("." + c)), this._parser.registerEscHandler({ intermediates: "/", final: c }, () => this.selectCharset("/" + c));
      this._parser.registerEscHandler({ intermediates: "#", final: "8" }, () => this.screenAlignmentPattern()), this._parser.setErrorHandler((c) => (this._logService.error("Parsing error: ", c), c)), this._parser.registerDcsHandler({ intermediates: "$", final: "q" }, new Xi((c, d) => this.requestStatusString(c, d)));
    }
    getAttrData() {
      return this._curAttrData;
    }
    _preserveStack(e, i, r, n) {
      this._parseStack.paused = true, this._parseStack.cursorStartX = e, this._parseStack.cursorStartY = i, this._parseStack.decodedLength = r, this._parseStack.position = n;
    }
    _logSlowResolvingAsync(e) {
      this._logService.logLevel <= 3 && Promise.race([e, new Promise((i, r) => setTimeout(() => r("#SLOW_TIMEOUT"), vl))]).catch((i) => {
        if (i !== "#SLOW_TIMEOUT") throw i;
        console.warn(`async parser handler taking longer than ${vl} ms`);
      });
    }
    _getCurrentLinkId() {
      return this._curAttrData.extended.urlId;
    }
    parse(e, i) {
      let r, n = this._activeBuffer.x, o = this._activeBuffer.y, l = 0, a = this._parseStack.paused;
      if (a) {
        if (r = this._parser.parse(this._parseBuffer, this._parseStack.decodedLength, i)) return this._logSlowResolvingAsync(r), r;
        n = this._parseStack.cursorStartX, o = this._parseStack.cursorStartY, this._parseStack.paused = false, e.length > ut && (l = this._parseStack.position + ut);
      }
      if (this._logService.logLevel <= 1 && this._logService.debug(`parsing data ${typeof e == "string" ? ` "${e}"` : ` "${Array.prototype.map.call(e, (c) => String.fromCharCode(c)).join("")}"`}`), this._logService.logLevel === 0 && this._logService.trace("parsing data (codes)", typeof e == "string" ? e.split("").map((c) => c.charCodeAt(0)) : e), this._parseBuffer.length < e.length && this._parseBuffer.length < ut && (this._parseBuffer = new Uint32Array(Math.min(e.length, ut))), a || this._dirtyRowTracker.clearRange(), e.length > ut) for (let c = l; c < e.length; c += ut) {
        let d = c + ut < e.length ? c + ut : e.length, _2 = typeof e == "string" ? this._stringDecoder.decode(e.substring(c, d), this._parseBuffer) : this._utf8Decoder.decode(e.subarray(c, d), this._parseBuffer);
        if (r = this._parser.parse(this._parseBuffer, _2)) return this._preserveStack(n, o, _2, c), this._logSlowResolvingAsync(r), r;
      }
      else if (!a) {
        let c = typeof e == "string" ? this._stringDecoder.decode(e, this._parseBuffer) : this._utf8Decoder.decode(e, this._parseBuffer);
        if (r = this._parser.parse(this._parseBuffer, c)) return this._preserveStack(n, o, c, 0), this._logSlowResolvingAsync(r), r;
      }
      (this._activeBuffer.x !== n || this._activeBuffer.y !== o) && this._onCursorMove.fire();
      let u = this._dirtyRowTracker.end + (this._bufferService.buffer.ybase - this._bufferService.buffer.ydisp), h2 = this._dirtyRowTracker.start + (this._bufferService.buffer.ybase - this._bufferService.buffer.ydisp);
      h2 < this._bufferService.rows && this._onRequestRefreshRows.fire({ start: Math.min(h2, this._bufferService.rows - 1), end: Math.min(u, this._bufferService.rows - 1) });
    }
    print(e, i, r) {
      let n, o, l = this._charsetService.charset, a = this._optionsService.rawOptions.screenReaderMode, u = this._bufferService.cols, h2 = this._coreService.decPrivateModes.wraparound, c = this._coreService.modes.insertMode, d = this._curAttrData, _2 = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
      this._dirtyRowTracker.markDirty(this._activeBuffer.y), this._activeBuffer.x && r - i > 0 && _2.getWidth(this._activeBuffer.x - 1) === 2 && _2.setCellFromCodepoint(this._activeBuffer.x - 1, 0, 1, d);
      let p2 = this._parser.precedingJoinState;
      for (let m2 = i; m2 < r; ++m2) {
        if (n = e[m2], n < 127 && l) {
          let O2 = l[String.fromCharCode(n)];
          O2 && (n = O2.charCodeAt(0));
        }
        let f = this._unicodeService.charProperties(n, p2);
        o = Ae.extractWidth(f);
        let A2 = Ae.extractShouldJoin(f), R = A2 ? Ae.extractWidth(p2) : 0;
        if (p2 = f, a && this._onA11yChar.fire(Ce(n)), this._getCurrentLinkId() && this._oscLinkService.addLineToLink(this._getCurrentLinkId(), this._activeBuffer.ybase + this._activeBuffer.y), this._activeBuffer.x + o - R > u) {
          if (h2) {
            let O2 = _2, I2 = this._activeBuffer.x - R;
            for (this._activeBuffer.x = R, this._activeBuffer.y++, this._activeBuffer.y === this._activeBuffer.scrollBottom + 1 ? (this._activeBuffer.y--, this._bufferService.scroll(this._eraseAttrData(), true)) : (this._activeBuffer.y >= this._bufferService.rows && (this._activeBuffer.y = this._bufferService.rows - 1), this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y).isWrapped = true), _2 = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y), R > 0 && _2 instanceof Ze && _2.copyCellsFrom(O2, I2, 0, R, false); I2 < u; ) O2.setCellFromCodepoint(I2++, 0, 1, d);
          } else if (this._activeBuffer.x = u - 1, o === 2) continue;
        }
        if (A2 && this._activeBuffer.x) {
          let O2 = _2.getWidth(this._activeBuffer.x - 1) ? 1 : 2;
          _2.addCodepointToCell(this._activeBuffer.x - O2, n, o);
          for (let I2 = o - R; --I2 >= 0; ) _2.setCellFromCodepoint(this._activeBuffer.x++, 0, 0, d);
          continue;
        }
        if (c && (_2.insertCells(this._activeBuffer.x, o - R, this._activeBuffer.getNullCell(d)), _2.getWidth(u - 1) === 2 && _2.setCellFromCodepoint(u - 1, 0, 1, d)), _2.setCellFromCodepoint(this._activeBuffer.x++, n, o, d), o > 0) for (; --o; ) _2.setCellFromCodepoint(this._activeBuffer.x++, 0, 0, d);
      }
      this._parser.precedingJoinState = p2, this._activeBuffer.x < u && r - i > 0 && _2.getWidth(this._activeBuffer.x) === 0 && !_2.hasContent(this._activeBuffer.x) && _2.setCellFromCodepoint(this._activeBuffer.x, 0, 1, d), this._dirtyRowTracker.markDirty(this._activeBuffer.y);
    }
    registerCsiHandler(e, i) {
      return e.final === "t" && !e.prefix && !e.intermediates ? this._parser.registerCsiHandler(e, (r) => bl(r.params[0], this._optionsService.rawOptions.windowOptions) ? i(r) : true) : this._parser.registerCsiHandler(e, i);
    }
    registerDcsHandler(e, i) {
      return this._parser.registerDcsHandler(e, new Xi(i));
    }
    registerEscHandler(e, i) {
      return this._parser.registerEscHandler(e, i);
    }
    registerOscHandler(e, i) {
      return this._parser.registerOscHandler(e, new pe(i));
    }
    bell() {
      return this._onRequestBell.fire(), true;
    }
    lineFeed() {
      return this._dirtyRowTracker.markDirty(this._activeBuffer.y), this._optionsService.rawOptions.convertEol && (this._activeBuffer.x = 0), this._activeBuffer.y++, this._activeBuffer.y === this._activeBuffer.scrollBottom + 1 ? (this._activeBuffer.y--, this._bufferService.scroll(this._eraseAttrData())) : this._activeBuffer.y >= this._bufferService.rows ? this._activeBuffer.y = this._bufferService.rows - 1 : this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y).isWrapped = false, this._activeBuffer.x >= this._bufferService.cols && this._activeBuffer.x--, this._dirtyRowTracker.markDirty(this._activeBuffer.y), this._onLineFeed.fire(), true;
    }
    carriageReturn() {
      return this._activeBuffer.x = 0, true;
    }
    backspace() {
      if (!this._coreService.decPrivateModes.reverseWraparound) return this._restrictCursor(), this._activeBuffer.x > 0 && this._activeBuffer.x--, true;
      if (this._restrictCursor(this._bufferService.cols), this._activeBuffer.x > 0) this._activeBuffer.x--;
      else if (this._activeBuffer.x === 0 && this._activeBuffer.y > this._activeBuffer.scrollTop && this._activeBuffer.y <= this._activeBuffer.scrollBottom && this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y)?.isWrapped) {
        this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y).isWrapped = false, this._activeBuffer.y--, this._activeBuffer.x = this._bufferService.cols - 1;
        let e = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
        e.hasWidth(this._activeBuffer.x) && !e.hasContent(this._activeBuffer.x) && this._activeBuffer.x--;
      }
      return this._restrictCursor(), true;
    }
    tab() {
      if (this._activeBuffer.x >= this._bufferService.cols) return true;
      let e = this._activeBuffer.x;
      return this._activeBuffer.x = this._activeBuffer.nextStop(), this._optionsService.rawOptions.screenReaderMode && this._onA11yTab.fire(this._activeBuffer.x - e), true;
    }
    shiftOut() {
      return this._charsetService.setgLevel(1), true;
    }
    shiftIn() {
      return this._charsetService.setgLevel(0), true;
    }
    _restrictCursor(e = this._bufferService.cols - 1) {
      this._activeBuffer.x = Math.min(e, Math.max(0, this._activeBuffer.x)), this._activeBuffer.y = this._coreService.decPrivateModes.origin ? Math.min(this._activeBuffer.scrollBottom, Math.max(this._activeBuffer.scrollTop, this._activeBuffer.y)) : Math.min(this._bufferService.rows - 1, Math.max(0, this._activeBuffer.y)), this._dirtyRowTracker.markDirty(this._activeBuffer.y);
    }
    _setCursor(e, i) {
      this._dirtyRowTracker.markDirty(this._activeBuffer.y), this._coreService.decPrivateModes.origin ? (this._activeBuffer.x = e, this._activeBuffer.y = this._activeBuffer.scrollTop + i) : (this._activeBuffer.x = e, this._activeBuffer.y = i), this._restrictCursor(), this._dirtyRowTracker.markDirty(this._activeBuffer.y);
    }
    _moveCursor(e, i) {
      this._restrictCursor(), this._setCursor(this._activeBuffer.x + e, this._activeBuffer.y + i);
    }
    cursorUp(e) {
      let i = this._activeBuffer.y - this._activeBuffer.scrollTop;
      return i >= 0 ? this._moveCursor(0, -Math.min(i, e.params[0] || 1)) : this._moveCursor(0, -(e.params[0] || 1)), true;
    }
    cursorDown(e) {
      let i = this._activeBuffer.scrollBottom - this._activeBuffer.y;
      return i >= 0 ? this._moveCursor(0, Math.min(i, e.params[0] || 1)) : this._moveCursor(0, e.params[0] || 1), true;
    }
    cursorForward(e) {
      return this._moveCursor(e.params[0] || 1, 0), true;
    }
    cursorBackward(e) {
      return this._moveCursor(-(e.params[0] || 1), 0), true;
    }
    cursorNextLine(e) {
      return this.cursorDown(e), this._activeBuffer.x = 0, true;
    }
    cursorPrecedingLine(e) {
      return this.cursorUp(e), this._activeBuffer.x = 0, true;
    }
    cursorCharAbsolute(e) {
      return this._setCursor((e.params[0] || 1) - 1, this._activeBuffer.y), true;
    }
    cursorPosition(e) {
      return this._setCursor(e.length >= 2 ? (e.params[1] || 1) - 1 : 0, (e.params[0] || 1) - 1), true;
    }
    charPosAbsolute(e) {
      return this._setCursor((e.params[0] || 1) - 1, this._activeBuffer.y), true;
    }
    hPositionRelative(e) {
      return this._moveCursor(e.params[0] || 1, 0), true;
    }
    linePosAbsolute(e) {
      return this._setCursor(this._activeBuffer.x, (e.params[0] || 1) - 1), true;
    }
    vPositionRelative(e) {
      return this._moveCursor(0, e.params[0] || 1), true;
    }
    hVPosition(e) {
      return this.cursorPosition(e), true;
    }
    tabClear(e) {
      let i = e.params[0];
      return i === 0 ? delete this._activeBuffer.tabs[this._activeBuffer.x] : i === 3 && (this._activeBuffer.tabs = {}), true;
    }
    cursorForwardTab(e) {
      if (this._activeBuffer.x >= this._bufferService.cols) return true;
      let i = e.params[0] || 1;
      for (; i--; ) this._activeBuffer.x = this._activeBuffer.nextStop();
      return true;
    }
    cursorBackwardTab(e) {
      if (this._activeBuffer.x >= this._bufferService.cols) return true;
      let i = e.params[0] || 1;
      for (; i--; ) this._activeBuffer.x = this._activeBuffer.prevStop();
      return true;
    }
    selectProtected(e) {
      let i = e.params[0];
      return i === 1 && (this._curAttrData.bg |= 536870912), (i === 2 || i === 0) && (this._curAttrData.bg &= -536870913), true;
    }
    _eraseInBufferLine(e, i, r, n = false, o = false) {
      let l = this._activeBuffer.lines.get(this._activeBuffer.ybase + e);
      l.replaceCells(i, r, this._activeBuffer.getNullCell(this._eraseAttrData()), o), n && (l.isWrapped = false);
    }
    _resetBufferLine(e, i = false) {
      let r = this._activeBuffer.lines.get(this._activeBuffer.ybase + e);
      r && (r.fill(this._activeBuffer.getNullCell(this._eraseAttrData()), i), this._bufferService.buffer.clearMarkers(this._activeBuffer.ybase + e), r.isWrapped = false);
    }
    eraseInDisplay(e, i = false) {
      this._restrictCursor(this._bufferService.cols);
      let r;
      switch (e.params[0]) {
        case 0:
          for (r = this._activeBuffer.y, this._dirtyRowTracker.markDirty(r), this._eraseInBufferLine(r++, this._activeBuffer.x, this._bufferService.cols, this._activeBuffer.x === 0, i); r < this._bufferService.rows; r++) this._resetBufferLine(r, i);
          this._dirtyRowTracker.markDirty(r);
          break;
        case 1:
          for (r = this._activeBuffer.y, this._dirtyRowTracker.markDirty(r), this._eraseInBufferLine(r, 0, this._activeBuffer.x + 1, true, i), this._activeBuffer.x + 1 >= this._bufferService.cols && (this._activeBuffer.lines.get(r + 1).isWrapped = false); r--; ) this._resetBufferLine(r, i);
          this._dirtyRowTracker.markDirty(0);
          break;
        case 2:
          if (this._optionsService.rawOptions.scrollOnEraseInDisplay) {
            for (r = this._bufferService.rows, this._dirtyRowTracker.markRangeDirty(0, r - 1); r-- && !this._activeBuffer.lines.get(this._activeBuffer.ybase + r)?.getTrimmedLength(); ) ;
            for (; r >= 0; r--) this._bufferService.scroll(this._eraseAttrData());
          } else {
            for (r = this._bufferService.rows, this._dirtyRowTracker.markDirty(r - 1); r--; ) this._resetBufferLine(r, i);
            this._dirtyRowTracker.markDirty(0);
          }
          break;
        case 3:
          let n = this._activeBuffer.lines.length - this._bufferService.rows;
          n > 0 && (this._activeBuffer.lines.trimStart(n), this._activeBuffer.ybase = Math.max(this._activeBuffer.ybase - n, 0), this._activeBuffer.ydisp = Math.max(this._activeBuffer.ydisp - n, 0), this._onScroll.fire(0));
          break;
      }
      return true;
    }
    eraseInLine(e, i = false) {
      switch (this._restrictCursor(this._bufferService.cols), e.params[0]) {
        case 0:
          this._eraseInBufferLine(this._activeBuffer.y, this._activeBuffer.x, this._bufferService.cols, this._activeBuffer.x === 0, i);
          break;
        case 1:
          this._eraseInBufferLine(this._activeBuffer.y, 0, this._activeBuffer.x + 1, false, i);
          break;
        case 2:
          this._eraseInBufferLine(this._activeBuffer.y, 0, this._bufferService.cols, true, i);
          break;
      }
      return this._dirtyRowTracker.markDirty(this._activeBuffer.y), true;
    }
    insertLines(e) {
      this._restrictCursor();
      let i = e.params[0] || 1;
      if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
      let r = this._activeBuffer.ybase + this._activeBuffer.y, n = this._bufferService.rows - 1 - this._activeBuffer.scrollBottom, o = this._bufferService.rows - 1 + this._activeBuffer.ybase - n + 1;
      for (; i--; ) this._activeBuffer.lines.splice(o - 1, 1), this._activeBuffer.lines.splice(r, 0, this._activeBuffer.getBlankLine(this._eraseAttrData()));
      return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.y, this._activeBuffer.scrollBottom), this._activeBuffer.x = 0, true;
    }
    deleteLines(e) {
      this._restrictCursor();
      let i = e.params[0] || 1;
      if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
      let r = this._activeBuffer.ybase + this._activeBuffer.y, n;
      for (n = this._bufferService.rows - 1 - this._activeBuffer.scrollBottom, n = this._bufferService.rows - 1 + this._activeBuffer.ybase - n; i--; ) this._activeBuffer.lines.splice(r, 1), this._activeBuffer.lines.splice(n, 0, this._activeBuffer.getBlankLine(this._eraseAttrData()));
      return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.y, this._activeBuffer.scrollBottom), this._activeBuffer.x = 0, true;
    }
    insertChars(e) {
      this._restrictCursor();
      let i = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
      return i && (i.insertCells(this._activeBuffer.x, e.params[0] || 1, this._activeBuffer.getNullCell(this._eraseAttrData())), this._dirtyRowTracker.markDirty(this._activeBuffer.y)), true;
    }
    deleteChars(e) {
      this._restrictCursor();
      let i = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
      return i && (i.deleteCells(this._activeBuffer.x, e.params[0] || 1, this._activeBuffer.getNullCell(this._eraseAttrData())), this._dirtyRowTracker.markDirty(this._activeBuffer.y)), true;
    }
    scrollUp(e) {
      let i = e.params[0] || 1;
      for (; i--; ) this._activeBuffer.lines.splice(this._activeBuffer.ybase + this._activeBuffer.scrollTop, 1), this._activeBuffer.lines.splice(this._activeBuffer.ybase + this._activeBuffer.scrollBottom, 0, this._activeBuffer.getBlankLine(this._eraseAttrData()));
      return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
    }
    scrollDown(e) {
      let i = e.params[0] || 1;
      for (; i--; ) this._activeBuffer.lines.splice(this._activeBuffer.ybase + this._activeBuffer.scrollBottom, 1), this._activeBuffer.lines.splice(this._activeBuffer.ybase + this._activeBuffer.scrollTop, 0, this._activeBuffer.getBlankLine(X));
      return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
    }
    scrollLeft(e) {
      if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
      let i = e.params[0] || 1;
      for (let r = this._activeBuffer.scrollTop; r <= this._activeBuffer.scrollBottom; ++r) {
        let n = this._activeBuffer.lines.get(this._activeBuffer.ybase + r);
        n.deleteCells(0, i, this._activeBuffer.getNullCell(this._eraseAttrData())), n.isWrapped = false;
      }
      return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
    }
    scrollRight(e) {
      if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
      let i = e.params[0] || 1;
      for (let r = this._activeBuffer.scrollTop; r <= this._activeBuffer.scrollBottom; ++r) {
        let n = this._activeBuffer.lines.get(this._activeBuffer.ybase + r);
        n.insertCells(0, i, this._activeBuffer.getNullCell(this._eraseAttrData())), n.isWrapped = false;
      }
      return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
    }
    insertColumns(e) {
      if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
      let i = e.params[0] || 1;
      for (let r = this._activeBuffer.scrollTop; r <= this._activeBuffer.scrollBottom; ++r) {
        let n = this._activeBuffer.lines.get(this._activeBuffer.ybase + r);
        n.insertCells(this._activeBuffer.x, i, this._activeBuffer.getNullCell(this._eraseAttrData())), n.isWrapped = false;
      }
      return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
    }
    deleteColumns(e) {
      if (this._activeBuffer.y > this._activeBuffer.scrollBottom || this._activeBuffer.y < this._activeBuffer.scrollTop) return true;
      let i = e.params[0] || 1;
      for (let r = this._activeBuffer.scrollTop; r <= this._activeBuffer.scrollBottom; ++r) {
        let n = this._activeBuffer.lines.get(this._activeBuffer.ybase + r);
        n.deleteCells(this._activeBuffer.x, i, this._activeBuffer.getNullCell(this._eraseAttrData())), n.isWrapped = false;
      }
      return this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom), true;
    }
    eraseChars(e) {
      this._restrictCursor();
      let i = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y);
      return i && (i.replaceCells(this._activeBuffer.x, this._activeBuffer.x + (e.params[0] || 1), this._activeBuffer.getNullCell(this._eraseAttrData())), this._dirtyRowTracker.markDirty(this._activeBuffer.y)), true;
    }
    repeatPrecedingCharacter(e) {
      let i = this._parser.precedingJoinState;
      if (!i) return true;
      let r = e.params[0] || 1, n = Ae.extractWidth(i), o = this._activeBuffer.x - n, a = this._activeBuffer.lines.get(this._activeBuffer.ybase + this._activeBuffer.y).getString(o), u = new Uint32Array(a.length * r), h2 = 0;
      for (let d = 0; d < a.length; ) {
        let _2 = a.codePointAt(d) || 0;
        u[h2++] = _2, d += _2 > 65535 ? 2 : 1;
      }
      let c = h2;
      for (let d = 1; d < r; ++d) u.copyWithin(c, 0, h2), c += h2;
      return this.print(u, 0, c), true;
    }
    sendDeviceAttributesPrimary(e) {
      return e.params[0] > 0 || (this._is("xterm") || this._is("rxvt-unicode") || this._is("screen") ? this._coreService.triggerDataEvent(b2.ESC + "[?1;2c") : this._is("linux") && this._coreService.triggerDataEvent(b2.ESC + "[?6c")), true;
    }
    sendDeviceAttributesSecondary(e) {
      return e.params[0] > 0 || (this._is("xterm") ? this._coreService.triggerDataEvent(b2.ESC + "[>0;276;0c") : this._is("rxvt-unicode") ? this._coreService.triggerDataEvent(b2.ESC + "[>85;95;0c") : this._is("linux") ? this._coreService.triggerDataEvent(e.params[0] + "c") : this._is("screen") && this._coreService.triggerDataEvent(b2.ESC + "[>83;40003;0c")), true;
    }
    _is(e) {
      return (this._optionsService.rawOptions.termName + "").indexOf(e) === 0;
    }
    setMode(e) {
      for (let i = 0; i < e.length; i++) switch (e.params[i]) {
        case 4:
          this._coreService.modes.insertMode = true;
          break;
        case 20:
          this._optionsService.options.convertEol = true;
          break;
      }
      return true;
    }
    setModePrivate(e) {
      for (let i = 0; i < e.length; i++) switch (e.params[i]) {
        case 1:
          this._coreService.decPrivateModes.applicationCursorKeys = true;
          break;
        case 2:
          this._charsetService.setgCharset(0, Je), this._charsetService.setgCharset(1, Je), this._charsetService.setgCharset(2, Je), this._charsetService.setgCharset(3, Je);
          break;
        case 3:
          this._optionsService.rawOptions.windowOptions.setWinLines && (this._bufferService.resize(132, this._bufferService.rows), this._onRequestReset.fire());
          break;
        case 6:
          this._coreService.decPrivateModes.origin = true, this._setCursor(0, 0);
          break;
        case 7:
          this._coreService.decPrivateModes.wraparound = true;
          break;
        case 12:
          this._optionsService.options.cursorBlink = true;
          break;
        case 45:
          this._coreService.decPrivateModes.reverseWraparound = true;
          break;
        case 66:
          this._logService.debug("Serial port requested application keypad."), this._coreService.decPrivateModes.applicationKeypad = true, this._onRequestSyncScrollBar.fire();
          break;
        case 9:
          this._coreMouseService.activeProtocol = "X10";
          break;
        case 1e3:
          this._coreMouseService.activeProtocol = "VT200";
          break;
        case 1002:
          this._coreMouseService.activeProtocol = "DRAG";
          break;
        case 1003:
          this._coreMouseService.activeProtocol = "ANY";
          break;
        case 1004:
          this._coreService.decPrivateModes.sendFocus = true, this._onRequestSendFocus.fire();
          break;
        case 1005:
          this._logService.debug("DECSET 1005 not supported (see #2507)");
          break;
        case 1006:
          this._coreMouseService.activeEncoding = "SGR";
          break;
        case 1015:
          this._logService.debug("DECSET 1015 not supported (see #2507)");
          break;
        case 1016:
          this._coreMouseService.activeEncoding = "SGR_PIXELS";
          break;
        case 25:
          this._coreService.isCursorHidden = false;
          break;
        case 1048:
          this.saveCursor();
          break;
        case 1049:
          this.saveCursor();
        case 47:
        case 1047:
          this._bufferService.buffers.activateAltBuffer(this._eraseAttrData()), this._coreService.isCursorInitialized = true, this._onRequestRefreshRows.fire(void 0), this._onRequestSyncScrollBar.fire();
          break;
        case 2004:
          this._coreService.decPrivateModes.bracketedPasteMode = true;
          break;
        case 2026:
          this._coreService.decPrivateModes.synchronizedOutput = true;
          break;
      }
      return true;
    }
    resetMode(e) {
      for (let i = 0; i < e.length; i++) switch (e.params[i]) {
        case 4:
          this._coreService.modes.insertMode = false;
          break;
        case 20:
          this._optionsService.options.convertEol = false;
          break;
      }
      return true;
    }
    resetModePrivate(e) {
      for (let i = 0; i < e.length; i++) switch (e.params[i]) {
        case 1:
          this._coreService.decPrivateModes.applicationCursorKeys = false;
          break;
        case 3:
          this._optionsService.rawOptions.windowOptions.setWinLines && (this._bufferService.resize(80, this._bufferService.rows), this._onRequestReset.fire());
          break;
        case 6:
          this._coreService.decPrivateModes.origin = false, this._setCursor(0, 0);
          break;
        case 7:
          this._coreService.decPrivateModes.wraparound = false;
          break;
        case 12:
          this._optionsService.options.cursorBlink = false;
          break;
        case 45:
          this._coreService.decPrivateModes.reverseWraparound = false;
          break;
        case 66:
          this._logService.debug("Switching back to normal keypad."), this._coreService.decPrivateModes.applicationKeypad = false, this._onRequestSyncScrollBar.fire();
          break;
        case 9:
        case 1e3:
        case 1002:
        case 1003:
          this._coreMouseService.activeProtocol = "NONE";
          break;
        case 1004:
          this._coreService.decPrivateModes.sendFocus = false;
          break;
        case 1005:
          this._logService.debug("DECRST 1005 not supported (see #2507)");
          break;
        case 1006:
          this._coreMouseService.activeEncoding = "DEFAULT";
          break;
        case 1015:
          this._logService.debug("DECRST 1015 not supported (see #2507)");
          break;
        case 1016:
          this._coreMouseService.activeEncoding = "DEFAULT";
          break;
        case 25:
          this._coreService.isCursorHidden = true;
          break;
        case 1048:
          this.restoreCursor();
          break;
        case 1049:
        case 47:
        case 1047:
          this._bufferService.buffers.activateNormalBuffer(), e.params[i] === 1049 && this.restoreCursor(), this._coreService.isCursorInitialized = true, this._onRequestRefreshRows.fire(void 0), this._onRequestSyncScrollBar.fire();
          break;
        case 2004:
          this._coreService.decPrivateModes.bracketedPasteMode = false;
          break;
        case 2026:
          this._coreService.decPrivateModes.synchronizedOutput = false, this._onRequestRefreshRows.fire(void 0);
          break;
      }
      return true;
    }
    requestMode(e, i) {
      let r;
      ((P) => (P[P.NOT_RECOGNIZED = 0] = "NOT_RECOGNIZED", P[P.SET = 1] = "SET", P[P.RESET = 2] = "RESET", P[P.PERMANENTLY_SET = 3] = "PERMANENTLY_SET", P[P.PERMANENTLY_RESET = 4] = "PERMANENTLY_RESET"))(r ||= {});
      let n = this._coreService.decPrivateModes, { activeProtocol: o, activeEncoding: l } = this._coreMouseService, a = this._coreService, { buffers: u, cols: h2 } = this._bufferService, { active: c, alt: d } = u, _2 = this._optionsService.rawOptions, p2 = (A2, R) => (a.triggerDataEvent(`${b2.ESC}[${i ? "" : "?"}${A2};${R}$y`), true), m2 = (A2) => A2 ? 1 : 2, f = e.params[0];
      return i ? f === 2 ? p2(f, 4) : f === 4 ? p2(f, m2(a.modes.insertMode)) : f === 12 ? p2(f, 3) : f === 20 ? p2(f, m2(_2.convertEol)) : p2(f, 0) : f === 1 ? p2(f, m2(n.applicationCursorKeys)) : f === 3 ? p2(f, _2.windowOptions.setWinLines ? h2 === 80 ? 2 : h2 === 132 ? 1 : 0 : 0) : f === 6 ? p2(f, m2(n.origin)) : f === 7 ? p2(f, m2(n.wraparound)) : f === 8 ? p2(f, 3) : f === 9 ? p2(f, m2(o === "X10")) : f === 12 ? p2(f, m2(_2.cursorBlink)) : f === 25 ? p2(f, m2(!a.isCursorHidden)) : f === 45 ? p2(f, m2(n.reverseWraparound)) : f === 66 ? p2(f, m2(n.applicationKeypad)) : f === 67 ? p2(f, 4) : f === 1e3 ? p2(f, m2(o === "VT200")) : f === 1002 ? p2(f, m2(o === "DRAG")) : f === 1003 ? p2(f, m2(o === "ANY")) : f === 1004 ? p2(f, m2(n.sendFocus)) : f === 1005 ? p2(f, 4) : f === 1006 ? p2(f, m2(l === "SGR")) : f === 1015 ? p2(f, 4) : f === 1016 ? p2(f, m2(l === "SGR_PIXELS")) : f === 1048 ? p2(f, 1) : f === 47 || f === 1047 || f === 1049 ? p2(f, m2(c === d)) : f === 2004 ? p2(f, m2(n.bracketedPasteMode)) : f === 2026 ? p2(f, m2(n.synchronizedOutput)) : p2(f, 0);
    }
    _updateAttrColor(e, i, r, n, o) {
      return i === 2 ? (e |= 50331648, e &= -16777216, e |= De.fromColorRGB([r, n, o])) : i === 5 && (e &= -50331904, e |= 33554432 | r & 255), e;
    }
    _extractColor(e, i, r) {
      let n = [0, 0, -1, 0, 0, 0], o = 0, l = 0;
      do {
        if (n[l + o] = e.params[i + l], e.hasSubParams(i + l)) {
          let a = e.getSubParams(i + l), u = 0;
          do
            n[1] === 5 && (o = 1), n[l + u + 1 + o] = a[u];
          while (++u < a.length && u + l + 1 + o < n.length);
          break;
        }
        if (n[1] === 5 && l + o >= 2 || n[1] === 2 && l + o >= 5) break;
        n[1] && (o = 1);
      } while (++l + i < e.length && l + o < n.length);
      for (let a = 2; a < n.length; ++a) n[a] === -1 && (n[a] = 0);
      switch (n[0]) {
        case 38:
          r.fg = this._updateAttrColor(r.fg, n[1], n[3], n[4], n[5]);
          break;
        case 48:
          r.bg = this._updateAttrColor(r.bg, n[1], n[3], n[4], n[5]);
          break;
        case 58:
          r.extended = r.extended.clone(), r.extended.underlineColor = this._updateAttrColor(r.extended.underlineColor, n[1], n[3], n[4], n[5]);
      }
      return l;
    }
    _processUnderline(e, i) {
      i.extended = i.extended.clone(), (!~e || e > 5) && (e = 1), i.extended.underlineStyle = e, i.fg |= 268435456, e === 0 && (i.fg &= -268435457), i.updateExtended();
    }
    _processSGR0(e) {
      e.fg = X.fg, e.bg = X.bg, e.extended = e.extended.clone(), e.extended.underlineStyle = 0, e.extended.underlineColor &= -67108864, e.updateExtended();
    }
    charAttributes(e) {
      if (e.length === 1 && e.params[0] === 0) return this._processSGR0(this._curAttrData), true;
      let i = e.length, r, n = this._curAttrData;
      for (let o = 0; o < i; o++) r = e.params[o], r >= 30 && r <= 37 ? (n.fg &= -50331904, n.fg |= 16777216 | r - 30) : r >= 40 && r <= 47 ? (n.bg &= -50331904, n.bg |= 16777216 | r - 40) : r >= 90 && r <= 97 ? (n.fg &= -50331904, n.fg |= 16777216 | r - 90 | 8) : r >= 100 && r <= 107 ? (n.bg &= -50331904, n.bg |= 16777216 | r - 100 | 8) : r === 0 ? this._processSGR0(n) : r === 1 ? n.fg |= 134217728 : r === 3 ? n.bg |= 67108864 : r === 4 ? (n.fg |= 268435456, this._processUnderline(e.hasSubParams(o) ? e.getSubParams(o)[0] : 1, n)) : r === 5 ? n.fg |= 536870912 : r === 7 ? n.fg |= 67108864 : r === 8 ? n.fg |= 1073741824 : r === 9 ? n.fg |= 2147483648 : r === 2 ? n.bg |= 134217728 : r === 21 ? this._processUnderline(2, n) : r === 22 ? (n.fg &= -134217729, n.bg &= -134217729) : r === 23 ? n.bg &= -67108865 : r === 24 ? (n.fg &= -268435457, this._processUnderline(0, n)) : r === 25 ? n.fg &= -536870913 : r === 27 ? n.fg &= -67108865 : r === 28 ? n.fg &= -1073741825 : r === 29 ? n.fg &= 2147483647 : r === 39 ? (n.fg &= -67108864, n.fg |= X.fg & 16777215) : r === 49 ? (n.bg &= -67108864, n.bg |= X.bg & 16777215) : r === 38 || r === 48 || r === 58 ? o += this._extractColor(e, o, n) : r === 53 ? n.bg |= 1073741824 : r === 55 ? n.bg &= -1073741825 : r === 59 ? (n.extended = n.extended.clone(), n.extended.underlineColor = -1, n.updateExtended()) : r === 100 ? (n.fg &= -67108864, n.fg |= X.fg & 16777215, n.bg &= -67108864, n.bg |= X.bg & 16777215) : this._logService.debug("Unknown SGR attribute: %d.", r);
      return true;
    }
    deviceStatus(e) {
      switch (e.params[0]) {
        case 5:
          this._coreService.triggerDataEvent(`${b2.ESC}[0n`);
          break;
        case 6:
          let i = this._activeBuffer.y + 1, r = this._activeBuffer.x + 1;
          this._coreService.triggerDataEvent(`${b2.ESC}[${i};${r}R`);
          break;
      }
      return true;
    }
    deviceStatusPrivate(e) {
      switch (e.params[0]) {
        case 6:
          let i = this._activeBuffer.y + 1, r = this._activeBuffer.x + 1;
          this._coreService.triggerDataEvent(`${b2.ESC}[?${i};${r}R`);
          break;
        case 15:
          break;
        case 25:
          break;
        case 26:
          break;
        case 53:
          break;
      }
      return true;
    }
    softReset(e) {
      return this._coreService.isCursorHidden = false, this._onRequestSyncScrollBar.fire(), this._activeBuffer.scrollTop = 0, this._activeBuffer.scrollBottom = this._bufferService.rows - 1, this._curAttrData = X.clone(), this._coreService.reset(), this._charsetService.reset(), this._activeBuffer.savedX = 0, this._activeBuffer.savedY = this._activeBuffer.ybase, this._activeBuffer.savedCurAttrData.fg = this._curAttrData.fg, this._activeBuffer.savedCurAttrData.bg = this._curAttrData.bg, this._activeBuffer.savedCharset = this._charsetService.charset, this._coreService.decPrivateModes.origin = false, true;
    }
    setCursorStyle(e) {
      let i = e.length === 0 ? 1 : e.params[0];
      if (i === 0) this._coreService.decPrivateModes.cursorStyle = void 0, this._coreService.decPrivateModes.cursorBlink = void 0;
      else {
        switch (i) {
          case 1:
          case 2:
            this._coreService.decPrivateModes.cursorStyle = "block";
            break;
          case 3:
          case 4:
            this._coreService.decPrivateModes.cursorStyle = "underline";
            break;
          case 5:
          case 6:
            this._coreService.decPrivateModes.cursorStyle = "bar";
            break;
        }
        let r = i % 2 === 1;
        this._coreService.decPrivateModes.cursorBlink = r;
      }
      return true;
    }
    setScrollRegion(e) {
      let i = e.params[0] || 1, r;
      return (e.length < 2 || (r = e.params[1]) > this._bufferService.rows || r === 0) && (r = this._bufferService.rows), r > i && (this._activeBuffer.scrollTop = i - 1, this._activeBuffer.scrollBottom = r - 1, this._setCursor(0, 0)), true;
    }
    windowOptions(e) {
      if (!bl(e.params[0], this._optionsService.rawOptions.windowOptions)) return true;
      let i = e.length > 1 ? e.params[1] : 0;
      switch (e.params[0]) {
        case 14:
          i !== 2 && this._onRequestWindowsOptionsReport.fire(0);
          break;
        case 16:
          this._onRequestWindowsOptionsReport.fire(1);
          break;
        case 18:
          this._bufferService && this._coreService.triggerDataEvent(`${b2.ESC}[8;${this._bufferService.rows};${this._bufferService.cols}t`);
          break;
        case 22:
          (i === 0 || i === 2) && (this._windowTitleStack.push(this._windowTitle), this._windowTitleStack.length > _l && this._windowTitleStack.shift()), (i === 0 || i === 1) && (this._iconNameStack.push(this._iconName), this._iconNameStack.length > _l && this._iconNameStack.shift());
          break;
        case 23:
          (i === 0 || i === 2) && this._windowTitleStack.length && this.setTitle(this._windowTitleStack.pop()), (i === 0 || i === 1) && this._iconNameStack.length && this.setIconName(this._iconNameStack.pop());
          break;
      }
      return true;
    }
    saveCursor(e) {
      return this._activeBuffer.savedX = this._activeBuffer.x, this._activeBuffer.savedY = this._activeBuffer.ybase + this._activeBuffer.y, this._activeBuffer.savedCurAttrData.fg = this._curAttrData.fg, this._activeBuffer.savedCurAttrData.bg = this._curAttrData.bg, this._activeBuffer.savedCharset = this._charsetService.charset, true;
    }
    restoreCursor(e) {
      return this._activeBuffer.x = this._activeBuffer.savedX || 0, this._activeBuffer.y = Math.max(this._activeBuffer.savedY - this._activeBuffer.ybase, 0), this._curAttrData.fg = this._activeBuffer.savedCurAttrData.fg, this._curAttrData.bg = this._activeBuffer.savedCurAttrData.bg, this._charsetService.charset = this._savedCharset, this._activeBuffer.savedCharset && (this._charsetService.charset = this._activeBuffer.savedCharset), this._restrictCursor(), true;
    }
    setTitle(e) {
      return this._windowTitle = e, this._onTitleChange.fire(e), true;
    }
    setIconName(e) {
      return this._iconName = e, true;
    }
    setOrReportIndexedColor(e) {
      let i = [], r = e.split(";");
      for (; r.length > 1; ) {
        let n = r.shift(), o = r.shift();
        if (/^\d+$/.exec(n)) {
          let l = parseInt(n);
          if (Sl(l)) if (o === "?") i.push({ type: 0, index: l });
          else {
            let a = Ws(o);
            a && i.push({ type: 1, index: l, color: a });
          }
        }
      }
      return i.length && this._onColor.fire(i), true;
    }
    setHyperlink(e) {
      let i = e.indexOf(";");
      if (i === -1) return true;
      let r = e.slice(0, i).trim(), n = e.slice(i + 1);
      return n ? this._createHyperlink(r, n) : r.trim() ? false : this._finishHyperlink();
    }
    _createHyperlink(e, i) {
      this._getCurrentLinkId() && this._finishHyperlink();
      let r = e.split(":"), n, o = r.findIndex((l) => l.startsWith("id="));
      return o !== -1 && (n = r[o].slice(3) || void 0), this._curAttrData.extended = this._curAttrData.extended.clone(), this._curAttrData.extended.urlId = this._oscLinkService.registerLink({ id: n, uri: i }), this._curAttrData.updateExtended(), true;
    }
    _finishHyperlink() {
      return this._curAttrData.extended = this._curAttrData.extended.clone(), this._curAttrData.extended.urlId = 0, this._curAttrData.updateExtended(), true;
    }
    _setOrReportSpecialColor(e, i) {
      let r = e.split(";");
      for (let n = 0; n < r.length && !(i >= this._specialColors.length); ++n, ++i) if (r[n] === "?") this._onColor.fire([{ type: 0, index: this._specialColors[i] }]);
      else {
        let o = Ws(r[n]);
        o && this._onColor.fire([{ type: 1, index: this._specialColors[i], color: o }]);
      }
      return true;
    }
    setOrReportFgColor(e) {
      return this._setOrReportSpecialColor(e, 0);
    }
    setOrReportBgColor(e) {
      return this._setOrReportSpecialColor(e, 1);
    }
    setOrReportCursorColor(e) {
      return this._setOrReportSpecialColor(e, 2);
    }
    restoreIndexedColor(e) {
      if (!e) return this._onColor.fire([{ type: 2 }]), true;
      let i = [], r = e.split(";");
      for (let n = 0; n < r.length; ++n) if (/^\d+$/.exec(r[n])) {
        let o = parseInt(r[n]);
        Sl(o) && i.push({ type: 2, index: o });
      }
      return i.length && this._onColor.fire(i), true;
    }
    restoreFgColor(e) {
      return this._onColor.fire([{ type: 2, index: 256 }]), true;
    }
    restoreBgColor(e) {
      return this._onColor.fire([{ type: 2, index: 257 }]), true;
    }
    restoreCursorColor(e) {
      return this._onColor.fire([{ type: 2, index: 258 }]), true;
    }
    nextLine() {
      return this._activeBuffer.x = 0, this.index(), true;
    }
    keypadApplicationMode() {
      return this._logService.debug("Serial port requested application keypad."), this._coreService.decPrivateModes.applicationKeypad = true, this._onRequestSyncScrollBar.fire(), true;
    }
    keypadNumericMode() {
      return this._logService.debug("Switching back to normal keypad."), this._coreService.decPrivateModes.applicationKeypad = false, this._onRequestSyncScrollBar.fire(), true;
    }
    selectDefaultCharset() {
      return this._charsetService.setgLevel(0), this._charsetService.setgCharset(0, Je), true;
    }
    selectCharset(e) {
      return e.length !== 2 ? (this.selectDefaultCharset(), true) : (e[0] === "/" || this._charsetService.setgCharset(mc[e[0]], ne[e[1]] || Je), true);
    }
    index() {
      return this._restrictCursor(), this._activeBuffer.y++, this._activeBuffer.y === this._activeBuffer.scrollBottom + 1 ? (this._activeBuffer.y--, this._bufferService.scroll(this._eraseAttrData())) : this._activeBuffer.y >= this._bufferService.rows && (this._activeBuffer.y = this._bufferService.rows - 1), this._restrictCursor(), true;
    }
    tabSet() {
      return this._activeBuffer.tabs[this._activeBuffer.x] = true, true;
    }
    reverseIndex() {
      if (this._restrictCursor(), this._activeBuffer.y === this._activeBuffer.scrollTop) {
        let e = this._activeBuffer.scrollBottom - this._activeBuffer.scrollTop;
        this._activeBuffer.lines.shiftElements(this._activeBuffer.ybase + this._activeBuffer.y, e, 1), this._activeBuffer.lines.set(this._activeBuffer.ybase + this._activeBuffer.y, this._activeBuffer.getBlankLine(this._eraseAttrData())), this._dirtyRowTracker.markRangeDirty(this._activeBuffer.scrollTop, this._activeBuffer.scrollBottom);
      } else this._activeBuffer.y--, this._restrictCursor();
      return true;
    }
    fullReset() {
      return this._parser.reset(), this._onRequestReset.fire(), true;
    }
    reset() {
      this._curAttrData = X.clone(), this._eraseAttrDataInternal = X.clone();
    }
    _eraseAttrData() {
      return this._eraseAttrDataInternal.bg &= -67108864, this._eraseAttrDataInternal.bg |= this._curAttrData.bg & 67108863, this._eraseAttrDataInternal;
    }
    setgLevel(e) {
      return this._charsetService.setgLevel(e), true;
    }
    screenAlignmentPattern() {
      let e = new q();
      e.content = 1 << 22 | 69, e.fg = this._curAttrData.fg, e.bg = this._curAttrData.bg, this._setCursor(0, 0);
      for (let i = 0; i < this._bufferService.rows; ++i) {
        let r = this._activeBuffer.ybase + this._activeBuffer.y + i, n = this._activeBuffer.lines.get(r);
        n && (n.fill(e), n.isWrapped = false);
      }
      return this._dirtyRowTracker.markAllDirty(), this._setCursor(0, 0), true;
    }
    requestStatusString(e, i) {
      let r = (a) => (this._coreService.triggerDataEvent(`${b2.ESC}${a}${b2.ESC}\\`), true), n = this._bufferService.buffer, o = this._optionsService.rawOptions, l = { block: 2, underline: 4, bar: 6 };
      return r(e === '"q' ? `P1$r${this._curAttrData.isProtected() ? 1 : 0}"q` : e === '"p' ? 'P1$r61;1"p' : e === "r" ? `P1$r${n.scrollTop + 1};${n.scrollBottom + 1}r` : e === "m" ? "P1$r0m" : e === " q" ? `P1$r${l[o.cursorStyle] - (o.cursorBlink ? 1 : 0)} q` : "P0$r");
    }
    markRangeDirty(e, i) {
      this._dirtyRowTracker.markRangeDirty(e, i);
    }
  };
  var Zi = class {
    constructor(t2) {
      this._bufferService = t2;
      this.clearRange();
    }
    clearRange() {
      this.start = this._bufferService.buffer.y, this.end = this._bufferService.buffer.y;
    }
    markDirty(t2) {
      t2 < this.start ? this.start = t2 : t2 > this.end && (this.end = t2);
    }
    markRangeDirty(t2, e) {
      t2 > e && (gl = t2, t2 = e, e = gl), t2 < this.start && (this.start = t2), e > this.end && (this.end = e);
    }
    markAllDirty() {
      this.markRangeDirty(0, this._bufferService.rows - 1);
    }
  };
  Zi = M2([S2(0, F2)], Zi);
  function Sl(s15) {
    return 0 <= s15 && s15 < 256;
  }
  var _c = 5e7;
  var El = 12;
  var bc = 50;
  var gn = class extends D2 {
    constructor(e) {
      super();
      this._action = e;
      this._writeBuffer = [];
      this._callbacks = [];
      this._pendingData = 0;
      this._bufferOffset = 0;
      this._isSyncWriting = false;
      this._syncCalls = 0;
      this._didUserInput = false;
      this._onWriteParsed = this._register(new v2());
      this.onWriteParsed = this._onWriteParsed.event;
    }
    handleUserInput() {
      this._didUserInput = true;
    }
    writeSync(e, i) {
      if (i !== void 0 && this._syncCalls > i) {
        this._syncCalls = 0;
        return;
      }
      if (this._pendingData += e.length, this._writeBuffer.push(e), this._callbacks.push(void 0), this._syncCalls++, this._isSyncWriting) return;
      this._isSyncWriting = true;
      let r;
      for (; r = this._writeBuffer.shift(); ) {
        this._action(r);
        let n = this._callbacks.shift();
        n && n();
      }
      this._pendingData = 0, this._bufferOffset = 2147483647, this._isSyncWriting = false, this._syncCalls = 0;
    }
    write(e, i) {
      if (this._pendingData > _c) throw new Error("write data discarded, use flow control to avoid losing data");
      if (!this._writeBuffer.length) {
        if (this._bufferOffset = 0, this._didUserInput) {
          this._didUserInput = false, this._pendingData += e.length, this._writeBuffer.push(e), this._callbacks.push(i), this._innerWrite();
          return;
        }
        setTimeout(() => this._innerWrite());
      }
      this._pendingData += e.length, this._writeBuffer.push(e), this._callbacks.push(i);
    }
    _innerWrite(e = 0, i = true) {
      let r = e || performance.now();
      for (; this._writeBuffer.length > this._bufferOffset; ) {
        let n = this._writeBuffer[this._bufferOffset], o = this._action(n, i);
        if (o) {
          let a = (u) => performance.now() - r >= El ? setTimeout(() => this._innerWrite(0, u)) : this._innerWrite(r, u);
          o.catch((u) => (queueMicrotask(() => {
            throw u;
          }), Promise.resolve(false))).then(a);
          return;
        }
        let l = this._callbacks[this._bufferOffset];
        if (l && l(), this._bufferOffset++, this._pendingData -= n.length, performance.now() - r >= El) break;
      }
      this._writeBuffer.length > this._bufferOffset ? (this._bufferOffset > bc && (this._writeBuffer = this._writeBuffer.slice(this._bufferOffset), this._callbacks = this._callbacks.slice(this._bufferOffset), this._bufferOffset = 0), setTimeout(() => this._innerWrite())) : (this._writeBuffer.length = 0, this._callbacks.length = 0, this._pendingData = 0, this._bufferOffset = 0), this._onWriteParsed.fire();
    }
  };
  var ui = class {
    constructor(t2) {
      this._bufferService = t2;
      this._nextId = 1;
      this._entriesWithId = /* @__PURE__ */ new Map();
      this._dataByLinkId = /* @__PURE__ */ new Map();
    }
    registerLink(t2) {
      let e = this._bufferService.buffer;
      if (t2.id === void 0) {
        let a = e.addMarker(e.ybase + e.y), u = { data: t2, id: this._nextId++, lines: [a] };
        return a.onDispose(() => this._removeMarkerFromLink(u, a)), this._dataByLinkId.set(u.id, u), u.id;
      }
      let i = t2, r = this._getEntryIdKey(i), n = this._entriesWithId.get(r);
      if (n) return this.addLineToLink(n.id, e.ybase + e.y), n.id;
      let o = e.addMarker(e.ybase + e.y), l = { id: this._nextId++, key: this._getEntryIdKey(i), data: i, lines: [o] };
      return o.onDispose(() => this._removeMarkerFromLink(l, o)), this._entriesWithId.set(l.key, l), this._dataByLinkId.set(l.id, l), l.id;
    }
    addLineToLink(t2, e) {
      let i = this._dataByLinkId.get(t2);
      if (i && i.lines.every((r) => r.line !== e)) {
        let r = this._bufferService.buffer.addMarker(e);
        i.lines.push(r), r.onDispose(() => this._removeMarkerFromLink(i, r));
      }
    }
    getLinkData(t2) {
      return this._dataByLinkId.get(t2)?.data;
    }
    _getEntryIdKey(t2) {
      return `${t2.id};;${t2.uri}`;
    }
    _removeMarkerFromLink(t2, e) {
      let i = t2.lines.indexOf(e);
      i !== -1 && (t2.lines.splice(i, 1), t2.lines.length === 0 && (t2.data.id !== void 0 && this._entriesWithId.delete(t2.key), this._dataByLinkId.delete(t2.id)));
    }
  };
  ui = M2([S2(0, F2)], ui);
  var Tl = false;
  var Sn = class extends D2 {
    constructor(e) {
      super();
      this._windowsWrappingHeuristics = this._register(new ye());
      this._onBinary = this._register(new v2());
      this.onBinary = this._onBinary.event;
      this._onData = this._register(new v2());
      this.onData = this._onData.event;
      this._onLineFeed = this._register(new v2());
      this.onLineFeed = this._onLineFeed.event;
      this._onResize = this._register(new v2());
      this.onResize = this._onResize.event;
      this._onWriteParsed = this._register(new v2());
      this.onWriteParsed = this._onWriteParsed.event;
      this._onScroll = this._register(new v2());
      this._instantiationService = new ln(), this.optionsService = this._register(new dn(e)), this._instantiationService.setService(H, this.optionsService), this._bufferService = this._register(this._instantiationService.createInstance(ni)), this._instantiationService.setService(F2, this._bufferService), this._logService = this._register(this._instantiationService.createInstance(ii)), this._instantiationService.setService(nr, this._logService), this.coreService = this._register(this._instantiationService.createInstance(li)), this._instantiationService.setService(ge, this.coreService), this.coreMouseService = this._register(this._instantiationService.createInstance(ai)), this._instantiationService.setService(rr, this.coreMouseService), this.unicodeService = this._register(this._instantiationService.createInstance(Ae)), this._instantiationService.setService(Js, this.unicodeService), this._charsetService = this._instantiationService.createInstance(pn), this._instantiationService.setService(Zs, this._charsetService), this._oscLinkService = this._instantiationService.createInstance(ui), this._instantiationService.setService(sr, this._oscLinkService), this._inputHandler = this._register(new vn(this._bufferService, this._charsetService, this.coreService, this._logService, this.optionsService, this._oscLinkService, this.coreMouseService, this.unicodeService)), this._register($2.forward(this._inputHandler.onLineFeed, this._onLineFeed)), this._register(this._inputHandler), this._register($2.forward(this._bufferService.onResize, this._onResize)), this._register($2.forward(this.coreService.onData, this._onData)), this._register($2.forward(this.coreService.onBinary, this._onBinary)), this._register(this.coreService.onRequestScrollToBottom(() => this.scrollToBottom(true))), this._register(this.coreService.onUserInput(() => this._writeBuffer.handleUserInput())), this._register(this.optionsService.onMultipleOptionChange(["windowsMode", "windowsPty"], () => this._handleWindowsPtyOptionChange())), this._register(this._bufferService.onScroll(() => {
        this._onScroll.fire({ position: this._bufferService.buffer.ydisp }), this._inputHandler.markRangeDirty(this._bufferService.buffer.scrollTop, this._bufferService.buffer.scrollBottom);
      })), this._writeBuffer = this._register(new gn((i, r) => this._inputHandler.parse(i, r))), this._register($2.forward(this._writeBuffer.onWriteParsed, this._onWriteParsed));
    }
    get onScroll() {
      return this._onScrollApi || (this._onScrollApi = this._register(new v2()), this._onScroll.event((e) => {
        this._onScrollApi?.fire(e.position);
      })), this._onScrollApi.event;
    }
    get cols() {
      return this._bufferService.cols;
    }
    get rows() {
      return this._bufferService.rows;
    }
    get buffers() {
      return this._bufferService.buffers;
    }
    get options() {
      return this.optionsService.options;
    }
    set options(e) {
      for (let i in e) this.optionsService.options[i] = e[i];
    }
    write(e, i) {
      this._writeBuffer.write(e, i);
    }
    writeSync(e, i) {
      this._logService.logLevel <= 3 && !Tl && (this._logService.warn("writeSync is unreliable and will be removed soon."), Tl = true), this._writeBuffer.writeSync(e, i);
    }
    input(e, i = true) {
      this.coreService.triggerDataEvent(e, i);
    }
    resize(e, i) {
      isNaN(e) || isNaN(i) || (e = Math.max(e, ks), i = Math.max(i, Cs), this._bufferService.resize(e, i));
    }
    scroll(e, i = false) {
      this._bufferService.scroll(e, i);
    }
    scrollLines(e, i) {
      this._bufferService.scrollLines(e, i);
    }
    scrollPages(e) {
      this.scrollLines(e * (this.rows - 1));
    }
    scrollToTop() {
      this.scrollLines(-this._bufferService.buffer.ydisp);
    }
    scrollToBottom(e) {
      this.scrollLines(this._bufferService.buffer.ybase - this._bufferService.buffer.ydisp);
    }
    scrollToLine(e) {
      let i = e - this._bufferService.buffer.ydisp;
      i !== 0 && this.scrollLines(i);
    }
    registerEscHandler(e, i) {
      return this._inputHandler.registerEscHandler(e, i);
    }
    registerDcsHandler(e, i) {
      return this._inputHandler.registerDcsHandler(e, i);
    }
    registerCsiHandler(e, i) {
      return this._inputHandler.registerCsiHandler(e, i);
    }
    registerOscHandler(e, i) {
      return this._inputHandler.registerOscHandler(e, i);
    }
    _setup() {
      this._handleWindowsPtyOptionChange();
    }
    reset() {
      this._inputHandler.reset(), this._bufferService.reset(), this._charsetService.reset(), this.coreService.reset(), this.coreMouseService.reset();
    }
    _handleWindowsPtyOptionChange() {
      let e = false, i = this.optionsService.rawOptions.windowsPty;
      i && i.buildNumber !== void 0 && i.buildNumber !== void 0 ? e = i.backend === "conpty" && i.buildNumber < 21376 : this.optionsService.rawOptions.windowsMode && (e = true), e ? this._enableWindowsWrappingHeuristics() : this._windowsWrappingHeuristics.clear();
    }
    _enableWindowsWrappingHeuristics() {
      if (!this._windowsWrappingHeuristics.value) {
        let e = [];
        e.push(this.onLineFeed(Bs.bind(null, this._bufferService))), e.push(this.registerCsiHandler({ final: "H" }, () => (Bs(this._bufferService), false))), this._windowsWrappingHeuristics.value = C(() => {
          for (let i of e) i.dispose();
        });
      }
    }
  };
  var gc = { 48: ["0", ")"], 49: ["1", "!"], 50: ["2", "@"], 51: ["3", "#"], 52: ["4", "$"], 53: ["5", "%"], 54: ["6", "^"], 55: ["7", "&"], 56: ["8", "*"], 57: ["9", "("], 186: [";", ":"], 187: ["=", "+"], 188: [",", "<"], 189: ["-", "_"], 190: [".", ">"], 191: ["/", "?"], 192: ["`", "~"], 219: ["[", "{"], 220: ["\\", "|"], 221: ["]", "}"], 222: ["'", '"'] };
  function Il(s15, t2, e, i) {
    let r = { type: 0, cancel: false, key: void 0 }, n = (s15.shiftKey ? 1 : 0) | (s15.altKey ? 2 : 0) | (s15.ctrlKey ? 4 : 0) | (s15.metaKey ? 8 : 0);
    switch (s15.keyCode) {
      case 0:
        s15.key === "UIKeyInputUpArrow" ? t2 ? r.key = b2.ESC + "OA" : r.key = b2.ESC + "[A" : s15.key === "UIKeyInputLeftArrow" ? t2 ? r.key = b2.ESC + "OD" : r.key = b2.ESC + "[D" : s15.key === "UIKeyInputRightArrow" ? t2 ? r.key = b2.ESC + "OC" : r.key = b2.ESC + "[C" : s15.key === "UIKeyInputDownArrow" && (t2 ? r.key = b2.ESC + "OB" : r.key = b2.ESC + "[B");
        break;
      case 8:
        r.key = s15.ctrlKey ? "\b" : b2.DEL, s15.altKey && (r.key = b2.ESC + r.key);
        break;
      case 9:
        if (s15.shiftKey) {
          r.key = b2.ESC + "[Z";
          break;
        }
        r.key = b2.HT, r.cancel = true;
        break;
      case 13:
        r.key = s15.altKey ? b2.ESC + b2.CR : b2.CR, r.cancel = true;
        break;
      case 27:
        r.key = b2.ESC, s15.altKey && (r.key = b2.ESC + b2.ESC), r.cancel = true;
        break;
      case 37:
        if (s15.metaKey) break;
        n ? r.key = b2.ESC + "[1;" + (n + 1) + "D" : t2 ? r.key = b2.ESC + "OD" : r.key = b2.ESC + "[D";
        break;
      case 39:
        if (s15.metaKey) break;
        n ? r.key = b2.ESC + "[1;" + (n + 1) + "C" : t2 ? r.key = b2.ESC + "OC" : r.key = b2.ESC + "[C";
        break;
      case 38:
        if (s15.metaKey) break;
        n ? r.key = b2.ESC + "[1;" + (n + 1) + "A" : t2 ? r.key = b2.ESC + "OA" : r.key = b2.ESC + "[A";
        break;
      case 40:
        if (s15.metaKey) break;
        n ? r.key = b2.ESC + "[1;" + (n + 1) + "B" : t2 ? r.key = b2.ESC + "OB" : r.key = b2.ESC + "[B";
        break;
      case 45:
        !s15.shiftKey && !s15.ctrlKey && (r.key = b2.ESC + "[2~");
        break;
      case 46:
        n ? r.key = b2.ESC + "[3;" + (n + 1) + "~" : r.key = b2.ESC + "[3~";
        break;
      case 36:
        n ? r.key = b2.ESC + "[1;" + (n + 1) + "H" : t2 ? r.key = b2.ESC + "OH" : r.key = b2.ESC + "[H";
        break;
      case 35:
        n ? r.key = b2.ESC + "[1;" + (n + 1) + "F" : t2 ? r.key = b2.ESC + "OF" : r.key = b2.ESC + "[F";
        break;
      case 33:
        s15.shiftKey ? r.type = 2 : s15.ctrlKey ? r.key = b2.ESC + "[5;" + (n + 1) + "~" : r.key = b2.ESC + "[5~";
        break;
      case 34:
        s15.shiftKey ? r.type = 3 : s15.ctrlKey ? r.key = b2.ESC + "[6;" + (n + 1) + "~" : r.key = b2.ESC + "[6~";
        break;
      case 112:
        n ? r.key = b2.ESC + "[1;" + (n + 1) + "P" : r.key = b2.ESC + "OP";
        break;
      case 113:
        n ? r.key = b2.ESC + "[1;" + (n + 1) + "Q" : r.key = b2.ESC + "OQ";
        break;
      case 114:
        n ? r.key = b2.ESC + "[1;" + (n + 1) + "R" : r.key = b2.ESC + "OR";
        break;
      case 115:
        n ? r.key = b2.ESC + "[1;" + (n + 1) + "S" : r.key = b2.ESC + "OS";
        break;
      case 116:
        n ? r.key = b2.ESC + "[15;" + (n + 1) + "~" : r.key = b2.ESC + "[15~";
        break;
      case 117:
        n ? r.key = b2.ESC + "[17;" + (n + 1) + "~" : r.key = b2.ESC + "[17~";
        break;
      case 118:
        n ? r.key = b2.ESC + "[18;" + (n + 1) + "~" : r.key = b2.ESC + "[18~";
        break;
      case 119:
        n ? r.key = b2.ESC + "[19;" + (n + 1) + "~" : r.key = b2.ESC + "[19~";
        break;
      case 120:
        n ? r.key = b2.ESC + "[20;" + (n + 1) + "~" : r.key = b2.ESC + "[20~";
        break;
      case 121:
        n ? r.key = b2.ESC + "[21;" + (n + 1) + "~" : r.key = b2.ESC + "[21~";
        break;
      case 122:
        n ? r.key = b2.ESC + "[23;" + (n + 1) + "~" : r.key = b2.ESC + "[23~";
        break;
      case 123:
        n ? r.key = b2.ESC + "[24;" + (n + 1) + "~" : r.key = b2.ESC + "[24~";
        break;
      default:
        if (s15.ctrlKey && !s15.shiftKey && !s15.altKey && !s15.metaKey) s15.keyCode >= 65 && s15.keyCode <= 90 ? r.key = String.fromCharCode(s15.keyCode - 64) : s15.keyCode === 32 ? r.key = b2.NUL : s15.keyCode >= 51 && s15.keyCode <= 55 ? r.key = String.fromCharCode(s15.keyCode - 51 + 27) : s15.keyCode === 56 ? r.key = b2.DEL : s15.keyCode === 219 ? r.key = b2.ESC : s15.keyCode === 220 ? r.key = b2.FS : s15.keyCode === 221 && (r.key = b2.GS);
        else if ((!e || i) && s15.altKey && !s15.metaKey) {
          let l = gc[s15.keyCode]?.[s15.shiftKey ? 1 : 0];
          if (l) r.key = b2.ESC + l;
          else if (s15.keyCode >= 65 && s15.keyCode <= 90) {
            let a = s15.ctrlKey ? s15.keyCode - 64 : s15.keyCode + 32, u = String.fromCharCode(a);
            s15.shiftKey && (u = u.toUpperCase()), r.key = b2.ESC + u;
          } else if (s15.keyCode === 32) r.key = b2.ESC + (s15.ctrlKey ? b2.NUL : " ");
          else if (s15.key === "Dead" && s15.code.startsWith("Key")) {
            let a = s15.code.slice(3, 4);
            s15.shiftKey || (a = a.toLowerCase()), r.key = b2.ESC + a, r.cancel = true;
          }
        } else e && !s15.altKey && !s15.ctrlKey && !s15.shiftKey && s15.metaKey ? s15.keyCode === 65 && (r.type = 1) : s15.key && !s15.ctrlKey && !s15.altKey && !s15.metaKey && s15.keyCode >= 48 && s15.key.length === 1 ? r.key = s15.key : s15.key && s15.ctrlKey && (s15.key === "_" && (r.key = b2.US), s15.key === "@" && (r.key = b2.NUL));
        break;
    }
    return r;
  }
  var ee = 0;
  var En = class {
    constructor(t2) {
      this._getKey = t2;
      this._array = [];
      this._insertedValues = [];
      this._flushInsertedTask = new Jt();
      this._isFlushingInserted = false;
      this._deletedIndices = [];
      this._flushDeletedTask = new Jt();
      this._isFlushingDeleted = false;
    }
    clear() {
      this._array.length = 0, this._insertedValues.length = 0, this._flushInsertedTask.clear(), this._isFlushingInserted = false, this._deletedIndices.length = 0, this._flushDeletedTask.clear(), this._isFlushingDeleted = false;
    }
    insert(t2) {
      this._flushCleanupDeleted(), this._insertedValues.length === 0 && this._flushInsertedTask.enqueue(() => this._flushInserted()), this._insertedValues.push(t2);
    }
    _flushInserted() {
      let t2 = this._insertedValues.sort((n, o) => this._getKey(n) - this._getKey(o)), e = 0, i = 0, r = new Array(this._array.length + this._insertedValues.length);
      for (let n = 0; n < r.length; n++) i >= this._array.length || this._getKey(t2[e]) <= this._getKey(this._array[i]) ? (r[n] = t2[e], e++) : r[n] = this._array[i++];
      this._array = r, this._insertedValues.length = 0;
    }
    _flushCleanupInserted() {
      !this._isFlushingInserted && this._insertedValues.length > 0 && this._flushInsertedTask.flush();
    }
    delete(t2) {
      if (this._flushCleanupInserted(), this._array.length === 0) return false;
      let e = this._getKey(t2);
      if (e === void 0 || (ee = this._search(e), ee === -1) || this._getKey(this._array[ee]) !== e) return false;
      do
        if (this._array[ee] === t2) return this._deletedIndices.length === 0 && this._flushDeletedTask.enqueue(() => this._flushDeleted()), this._deletedIndices.push(ee), true;
      while (++ee < this._array.length && this._getKey(this._array[ee]) === e);
      return false;
    }
    _flushDeleted() {
      this._isFlushingDeleted = true;
      let t2 = this._deletedIndices.sort((n, o) => n - o), e = 0, i = new Array(this._array.length - t2.length), r = 0;
      for (let n = 0; n < this._array.length; n++) t2[e] === n ? e++ : i[r++] = this._array[n];
      this._array = i, this._deletedIndices.length = 0, this._isFlushingDeleted = false;
    }
    _flushCleanupDeleted() {
      !this._isFlushingDeleted && this._deletedIndices.length > 0 && this._flushDeletedTask.flush();
    }
    *getKeyIterator(t2) {
      if (this._flushCleanupInserted(), this._flushCleanupDeleted(), this._array.length !== 0 && (ee = this._search(t2), !(ee < 0 || ee >= this._array.length) && this._getKey(this._array[ee]) === t2)) do
        yield this._array[ee];
      while (++ee < this._array.length && this._getKey(this._array[ee]) === t2);
    }
    forEachByKey(t2, e) {
      if (this._flushCleanupInserted(), this._flushCleanupDeleted(), this._array.length !== 0 && (ee = this._search(t2), !(ee < 0 || ee >= this._array.length) && this._getKey(this._array[ee]) === t2)) do
        e(this._array[ee]);
      while (++ee < this._array.length && this._getKey(this._array[ee]) === t2);
    }
    values() {
      return this._flushCleanupInserted(), this._flushCleanupDeleted(), [...this._array].values();
    }
    _search(t2) {
      let e = 0, i = this._array.length - 1;
      for (; i >= e; ) {
        let r = e + i >> 1, n = this._getKey(this._array[r]);
        if (n > t2) i = r - 1;
        else if (n < t2) e = r + 1;
        else {
          for (; r > 0 && this._getKey(this._array[r - 1]) === t2; ) r--;
          return r;
        }
      }
      return e;
    }
  };
  var Us = 0;
  var yl = 0;
  var Tn = class extends D2 {
    constructor() {
      super();
      this._decorations = new En((e) => e?.marker.line);
      this._onDecorationRegistered = this._register(new v2());
      this.onDecorationRegistered = this._onDecorationRegistered.event;
      this._onDecorationRemoved = this._register(new v2());
      this.onDecorationRemoved = this._onDecorationRemoved.event;
      this._register(C(() => this.reset()));
    }
    get decorations() {
      return this._decorations.values();
    }
    registerDecoration(e) {
      if (e.marker.isDisposed) return;
      let i = new Ks(e);
      if (i) {
        let r = i.marker.onDispose(() => i.dispose()), n = i.onDispose(() => {
          n.dispose(), i && (this._decorations.delete(i) && this._onDecorationRemoved.fire(i), r.dispose());
        });
        this._decorations.insert(i), this._onDecorationRegistered.fire(i);
      }
      return i;
    }
    reset() {
      for (let e of this._decorations.values()) e.dispose();
      this._decorations.clear();
    }
    *getDecorationsAtCell(e, i, r) {
      let n = 0, o = 0;
      for (let l of this._decorations.getKeyIterator(i)) n = l.options.x ?? 0, o = n + (l.options.width ?? 1), e >= n && e < o && (!r || (l.options.layer ?? "bottom") === r) && (yield l);
    }
    forEachDecorationAtCell(e, i, r, n) {
      this._decorations.forEachByKey(i, (o) => {
        Us = o.options.x ?? 0, yl = Us + (o.options.width ?? 1), e >= Us && e < yl && (!r || (o.options.layer ?? "bottom") === r) && n(o);
      });
    }
  };
  var Ks = class extends Ee {
    constructor(e) {
      super();
      this.options = e;
      this.onRenderEmitter = this.add(new v2());
      this.onRender = this.onRenderEmitter.event;
      this._onDispose = this.add(new v2());
      this.onDispose = this._onDispose.event;
      this._cachedBg = null;
      this._cachedFg = null;
      this.marker = e.marker, this.options.overviewRulerOptions && !this.options.overviewRulerOptions.position && (this.options.overviewRulerOptions.position = "full");
    }
    get backgroundColorRGB() {
      return this._cachedBg === null && (this.options.backgroundColor ? this._cachedBg = z2.toColor(this.options.backgroundColor) : this._cachedBg = void 0), this._cachedBg;
    }
    get foregroundColorRGB() {
      return this._cachedFg === null && (this.options.foregroundColor ? this._cachedFg = z2.toColor(this.options.foregroundColor) : this._cachedFg = void 0), this._cachedFg;
    }
    dispose() {
      this._onDispose.fire(), super.dispose();
    }
  };
  var Sc = 1e3;
  var In = class {
    constructor(t2, e = Sc) {
      this._renderCallback = t2;
      this._debounceThresholdMS = e;
      this._lastRefreshMs = 0;
      this._additionalRefreshRequested = false;
    }
    dispose() {
      this._refreshTimeoutID && clearTimeout(this._refreshTimeoutID);
    }
    refresh(t2, e, i) {
      this._rowCount = i, t2 = t2 !== void 0 ? t2 : 0, e = e !== void 0 ? e : this._rowCount - 1, this._rowStart = this._rowStart !== void 0 ? Math.min(this._rowStart, t2) : t2, this._rowEnd = this._rowEnd !== void 0 ? Math.max(this._rowEnd, e) : e;
      let r = performance.now();
      if (r - this._lastRefreshMs >= this._debounceThresholdMS) this._lastRefreshMs = r, this._innerRefresh();
      else if (!this._additionalRefreshRequested) {
        let n = r - this._lastRefreshMs, o = this._debounceThresholdMS - n;
        this._additionalRefreshRequested = true, this._refreshTimeoutID = window.setTimeout(() => {
          this._lastRefreshMs = performance.now(), this._innerRefresh(), this._additionalRefreshRequested = false, this._refreshTimeoutID = void 0;
        }, o);
      }
    }
    _innerRefresh() {
      if (this._rowStart === void 0 || this._rowEnd === void 0 || this._rowCount === void 0) return;
      let t2 = Math.max(this._rowStart, 0), e = Math.min(this._rowEnd, this._rowCount - 1);
      this._rowStart = void 0, this._rowEnd = void 0, this._renderCallback(t2, e);
    }
  };
  var xl = 20;
  var wl = false;
  var Tt = class extends D2 {
    constructor(e, i, r, n) {
      super();
      this._terminal = e;
      this._coreBrowserService = r;
      this._renderService = n;
      this._rowColumns = /* @__PURE__ */ new WeakMap();
      this._liveRegionLineCount = 0;
      this._charsToConsume = [];
      this._charsToAnnounce = "";
      let o = this._coreBrowserService.mainDocument;
      this._accessibilityContainer = o.createElement("div"), this._accessibilityContainer.classList.add("xterm-accessibility"), this._rowContainer = o.createElement("div"), this._rowContainer.setAttribute("role", "list"), this._rowContainer.classList.add("xterm-accessibility-tree"), this._rowElements = [];
      for (let l = 0; l < this._terminal.rows; l++) this._rowElements[l] = this._createAccessibilityTreeNode(), this._rowContainer.appendChild(this._rowElements[l]);
      if (this._topBoundaryFocusListener = (l) => this._handleBoundaryFocus(l, 0), this._bottomBoundaryFocusListener = (l) => this._handleBoundaryFocus(l, 1), this._rowElements[0].addEventListener("focus", this._topBoundaryFocusListener), this._rowElements[this._rowElements.length - 1].addEventListener("focus", this._bottomBoundaryFocusListener), this._accessibilityContainer.appendChild(this._rowContainer), this._liveRegion = o.createElement("div"), this._liveRegion.classList.add("live-region"), this._liveRegion.setAttribute("aria-live", "assertive"), this._accessibilityContainer.appendChild(this._liveRegion), this._liveRegionDebouncer = this._register(new In(this._renderRows.bind(this))), !this._terminal.element) throw new Error("Cannot enable accessibility before Terminal.open");
      wl ? (this._accessibilityContainer.classList.add("debug"), this._rowContainer.classList.add("debug"), this._debugRootContainer = o.createElement("div"), this._debugRootContainer.classList.add("xterm"), this._debugRootContainer.appendChild(o.createTextNode("------start a11y------")), this._debugRootContainer.appendChild(this._accessibilityContainer), this._debugRootContainer.appendChild(o.createTextNode("------end a11y------")), this._terminal.element.insertAdjacentElement("afterend", this._debugRootContainer)) : this._terminal.element.insertAdjacentElement("afterbegin", this._accessibilityContainer), this._register(this._terminal.onResize((l) => this._handleResize(l.rows))), this._register(this._terminal.onRender((l) => this._refreshRows(l.start, l.end))), this._register(this._terminal.onScroll(() => this._refreshRows())), this._register(this._terminal.onA11yChar((l) => this._handleChar(l))), this._register(this._terminal.onLineFeed(() => this._handleChar(`
`))), this._register(this._terminal.onA11yTab((l) => this._handleTab(l))), this._register(this._terminal.onKey((l) => this._handleKey(l.key))), this._register(this._terminal.onBlur(() => this._clearLiveRegion())), this._register(this._renderService.onDimensionsChange(() => this._refreshRowsDimensions())), this._register(L(o, "selectionchange", () => this._handleSelectionChange())), this._register(this._coreBrowserService.onDprChange(() => this._refreshRowsDimensions())), this._refreshRowsDimensions(), this._refreshRows(), this._register(C(() => {
        wl ? this._debugRootContainer.remove() : this._accessibilityContainer.remove(), this._rowElements.length = 0;
      }));
    }
    _handleTab(e) {
      for (let i = 0; i < e; i++) this._handleChar(" ");
    }
    _handleChar(e) {
      this._liveRegionLineCount < xl + 1 && (this._charsToConsume.length > 0 ? this._charsToConsume.shift() !== e && (this._charsToAnnounce += e) : this._charsToAnnounce += e, e === `
` && (this._liveRegionLineCount++, this._liveRegionLineCount === xl + 1 && (this._liveRegion.textContent += _i.get())));
    }
    _clearLiveRegion() {
      this._liveRegion.textContent = "", this._liveRegionLineCount = 0;
    }
    _handleKey(e) {
      this._clearLiveRegion(), /\p{Control}/u.test(e) || this._charsToConsume.push(e);
    }
    _refreshRows(e, i) {
      this._liveRegionDebouncer.refresh(e, i, this._terminal.rows);
    }
    _renderRows(e, i) {
      let r = this._terminal.buffer, n = r.lines.length.toString();
      for (let o = e; o <= i; o++) {
        let l = r.lines.get(r.ydisp + o), a = [], u = l?.translateToString(true, void 0, void 0, a) || "", h2 = (r.ydisp + o + 1).toString(), c = this._rowElements[o];
        c && (u.length === 0 ? (c.textContent = "\xA0", this._rowColumns.set(c, [0, 1])) : (c.textContent = u, this._rowColumns.set(c, a)), c.setAttribute("aria-posinset", h2), c.setAttribute("aria-setsize", n), this._alignRowWidth(c));
      }
      this._announceCharacters();
    }
    _announceCharacters() {
      this._charsToAnnounce.length !== 0 && (this._liveRegion.textContent += this._charsToAnnounce, this._charsToAnnounce = "");
    }
    _handleBoundaryFocus(e, i) {
      let r = e.target, n = this._rowElements[i === 0 ? 1 : this._rowElements.length - 2], o = r.getAttribute("aria-posinset"), l = i === 0 ? "1" : `${this._terminal.buffer.lines.length}`;
      if (o === l || e.relatedTarget !== n) return;
      let a, u;
      if (i === 0 ? (a = r, u = this._rowElements.pop(), this._rowContainer.removeChild(u)) : (a = this._rowElements.shift(), u = r, this._rowContainer.removeChild(a)), a.removeEventListener("focus", this._topBoundaryFocusListener), u.removeEventListener("focus", this._bottomBoundaryFocusListener), i === 0) {
        let h2 = this._createAccessibilityTreeNode();
        this._rowElements.unshift(h2), this._rowContainer.insertAdjacentElement("afterbegin", h2);
      } else {
        let h2 = this._createAccessibilityTreeNode();
        this._rowElements.push(h2), this._rowContainer.appendChild(h2);
      }
      this._rowElements[0].addEventListener("focus", this._topBoundaryFocusListener), this._rowElements[this._rowElements.length - 1].addEventListener("focus", this._bottomBoundaryFocusListener), this._terminal.scrollLines(i === 0 ? -1 : 1), this._rowElements[i === 0 ? 1 : this._rowElements.length - 2].focus(), e.preventDefault(), e.stopImmediatePropagation();
    }
    _handleSelectionChange() {
      if (this._rowElements.length === 0) return;
      let e = this._coreBrowserService.mainDocument.getSelection();
      if (!e) return;
      if (e.isCollapsed) {
        this._rowContainer.contains(e.anchorNode) && this._terminal.clearSelection();
        return;
      }
      if (!e.anchorNode || !e.focusNode) {
        console.error("anchorNode and/or focusNode are null");
        return;
      }
      let i = { node: e.anchorNode, offset: e.anchorOffset }, r = { node: e.focusNode, offset: e.focusOffset };
      if ((i.node.compareDocumentPosition(r.node) & Node.DOCUMENT_POSITION_PRECEDING || i.node === r.node && i.offset > r.offset) && ([i, r] = [r, i]), i.node.compareDocumentPosition(this._rowElements[0]) & (Node.DOCUMENT_POSITION_CONTAINED_BY | Node.DOCUMENT_POSITION_FOLLOWING) && (i = { node: this._rowElements[0].childNodes[0], offset: 0 }), !this._rowContainer.contains(i.node)) return;
      let n = this._rowElements.slice(-1)[0];
      if (r.node.compareDocumentPosition(n) & (Node.DOCUMENT_POSITION_CONTAINED_BY | Node.DOCUMENT_POSITION_PRECEDING) && (r = { node: n, offset: n.textContent?.length ?? 0 }), !this._rowContainer.contains(r.node)) return;
      let o = ({ node: u, offset: h2 }) => {
        let c = u instanceof Text ? u.parentNode : u, d = parseInt(c?.getAttribute("aria-posinset"), 10) - 1;
        if (isNaN(d)) return console.warn("row is invalid. Race condition?"), null;
        let _2 = this._rowColumns.get(c);
        if (!_2) return console.warn("columns is null. Race condition?"), null;
        let p2 = h2 < _2.length ? _2[h2] : _2.slice(-1)[0] + 1;
        return p2 >= this._terminal.cols && (++d, p2 = 0), { row: d, column: p2 };
      }, l = o(i), a = o(r);
      if (!(!l || !a)) {
        if (l.row > a.row || l.row === a.row && l.column >= a.column) throw new Error("invalid range");
        this._terminal.select(l.column, l.row, (a.row - l.row) * this._terminal.cols - l.column + a.column);
      }
    }
    _handleResize(e) {
      this._rowElements[this._rowElements.length - 1].removeEventListener("focus", this._bottomBoundaryFocusListener);
      for (let i = this._rowContainer.children.length; i < this._terminal.rows; i++) this._rowElements[i] = this._createAccessibilityTreeNode(), this._rowContainer.appendChild(this._rowElements[i]);
      for (; this._rowElements.length > e; ) this._rowContainer.removeChild(this._rowElements.pop());
      this._rowElements[this._rowElements.length - 1].addEventListener("focus", this._bottomBoundaryFocusListener), this._refreshRowsDimensions();
    }
    _createAccessibilityTreeNode() {
      let e = this._coreBrowserService.mainDocument.createElement("div");
      return e.setAttribute("role", "listitem"), e.tabIndex = -1, this._refreshRowDimensions(e), e;
    }
    _refreshRowsDimensions() {
      if (this._renderService.dimensions.css.cell.height) {
        Object.assign(this._accessibilityContainer.style, { width: `${this._renderService.dimensions.css.canvas.width}px`, fontSize: `${this._terminal.options.fontSize}px` }), this._rowElements.length !== this._terminal.rows && this._handleResize(this._terminal.rows);
        for (let e = 0; e < this._terminal.rows; e++) this._refreshRowDimensions(this._rowElements[e]), this._alignRowWidth(this._rowElements[e]);
      }
    }
    _refreshRowDimensions(e) {
      e.style.height = `${this._renderService.dimensions.css.cell.height}px`;
    }
    _alignRowWidth(e) {
      e.style.transform = "";
      let i = e.getBoundingClientRect().width, r = this._rowColumns.get(e)?.slice(-1)?.[0];
      if (!r) return;
      let n = r * this._renderService.dimensions.css.cell.width;
      e.style.transform = `scaleX(${n / i})`;
    }
  };
  Tt = M2([S2(1, xt), S2(2, ae), S2(3, ce)], Tt);
  var hi = class extends D2 {
    constructor(e, i, r, n, o) {
      super();
      this._element = e;
      this._mouseService = i;
      this._renderService = r;
      this._bufferService = n;
      this._linkProviderService = o;
      this._linkCacheDisposables = [];
      this._isMouseOut = true;
      this._wasResized = false;
      this._activeLine = -1;
      this._onShowLinkUnderline = this._register(new v2());
      this.onShowLinkUnderline = this._onShowLinkUnderline.event;
      this._onHideLinkUnderline = this._register(new v2());
      this.onHideLinkUnderline = this._onHideLinkUnderline.event;
      this._register(C(() => {
        Ne(this._linkCacheDisposables), this._linkCacheDisposables.length = 0, this._lastMouseEvent = void 0, this._activeProviderReplies?.clear();
      })), this._register(this._bufferService.onResize(() => {
        this._clearCurrentLink(), this._wasResized = true;
      })), this._register(L(this._element, "mouseleave", () => {
        this._isMouseOut = true, this._clearCurrentLink();
      })), this._register(L(this._element, "mousemove", this._handleMouseMove.bind(this))), this._register(L(this._element, "mousedown", this._handleMouseDown.bind(this))), this._register(L(this._element, "mouseup", this._handleMouseUp.bind(this)));
    }
    get currentLink() {
      return this._currentLink;
    }
    _handleMouseMove(e) {
      this._lastMouseEvent = e;
      let i = this._positionFromMouseEvent(e, this._element, this._mouseService);
      if (!i) return;
      this._isMouseOut = false;
      let r = e.composedPath();
      for (let n = 0; n < r.length; n++) {
        let o = r[n];
        if (o.classList.contains("xterm")) break;
        if (o.classList.contains("xterm-hover")) return;
      }
      (!this._lastBufferCell || i.x !== this._lastBufferCell.x || i.y !== this._lastBufferCell.y) && (this._handleHover(i), this._lastBufferCell = i);
    }
    _handleHover(e) {
      if (this._activeLine !== e.y || this._wasResized) {
        this._clearCurrentLink(), this._askForLink(e, false), this._wasResized = false;
        return;
      }
      this._currentLink && this._linkAtPosition(this._currentLink.link, e) || (this._clearCurrentLink(), this._askForLink(e, true));
    }
    _askForLink(e, i) {
      (!this._activeProviderReplies || !i) && (this._activeProviderReplies?.forEach((n) => {
        n?.forEach((o) => {
          o.link.dispose && o.link.dispose();
        });
      }), this._activeProviderReplies = /* @__PURE__ */ new Map(), this._activeLine = e.y);
      let r = false;
      for (let [n, o] of this._linkProviderService.linkProviders.entries()) i ? this._activeProviderReplies?.get(n) && (r = this._checkLinkProviderResult(n, e, r)) : o.provideLinks(e.y, (l) => {
        if (this._isMouseOut) return;
        let a = l?.map((u) => ({ link: u }));
        this._activeProviderReplies?.set(n, a), r = this._checkLinkProviderResult(n, e, r), this._activeProviderReplies?.size === this._linkProviderService.linkProviders.length && this._removeIntersectingLinks(e.y, this._activeProviderReplies);
      });
    }
    _removeIntersectingLinks(e, i) {
      let r = /* @__PURE__ */ new Set();
      for (let n = 0; n < i.size; n++) {
        let o = i.get(n);
        if (o) for (let l = 0; l < o.length; l++) {
          let a = o[l], u = a.link.range.start.y < e ? 0 : a.link.range.start.x, h2 = a.link.range.end.y > e ? this._bufferService.cols : a.link.range.end.x;
          for (let c = u; c <= h2; c++) {
            if (r.has(c)) {
              o.splice(l--, 1);
              break;
            }
            r.add(c);
          }
        }
      }
    }
    _checkLinkProviderResult(e, i, r) {
      if (!this._activeProviderReplies) return r;
      let n = this._activeProviderReplies.get(e), o = false;
      for (let l = 0; l < e; l++) (!this._activeProviderReplies.has(l) || this._activeProviderReplies.get(l)) && (o = true);
      if (!o && n) {
        let l = n.find((a) => this._linkAtPosition(a.link, i));
        l && (r = true, this._handleNewLink(l));
      }
      if (this._activeProviderReplies.size === this._linkProviderService.linkProviders.length && !r) for (let l = 0; l < this._activeProviderReplies.size; l++) {
        let a = this._activeProviderReplies.get(l)?.find((u) => this._linkAtPosition(u.link, i));
        if (a) {
          r = true, this._handleNewLink(a);
          break;
        }
      }
      return r;
    }
    _handleMouseDown() {
      this._mouseDownLink = this._currentLink;
    }
    _handleMouseUp(e) {
      if (!this._currentLink) return;
      let i = this._positionFromMouseEvent(e, this._element, this._mouseService);
      i && this._mouseDownLink && Ec(this._mouseDownLink.link, this._currentLink.link) && this._linkAtPosition(this._currentLink.link, i) && this._currentLink.link.activate(e, this._currentLink.link.text);
    }
    _clearCurrentLink(e, i) {
      !this._currentLink || !this._lastMouseEvent || (!e || !i || this._currentLink.link.range.start.y >= e && this._currentLink.link.range.end.y <= i) && (this._linkLeave(this._element, this._currentLink.link, this._lastMouseEvent), this._currentLink = void 0, Ne(this._linkCacheDisposables), this._linkCacheDisposables.length = 0);
    }
    _handleNewLink(e) {
      if (!this._lastMouseEvent) return;
      let i = this._positionFromMouseEvent(this._lastMouseEvent, this._element, this._mouseService);
      i && this._linkAtPosition(e.link, i) && (this._currentLink = e, this._currentLink.state = { decorations: { underline: e.link.decorations === void 0 ? true : e.link.decorations.underline, pointerCursor: e.link.decorations === void 0 ? true : e.link.decorations.pointerCursor }, isHovered: true }, this._linkHover(this._element, e.link, this._lastMouseEvent), e.link.decorations = {}, Object.defineProperties(e.link.decorations, { pointerCursor: { get: () => this._currentLink?.state?.decorations.pointerCursor, set: (r) => {
        this._currentLink?.state && this._currentLink.state.decorations.pointerCursor !== r && (this._currentLink.state.decorations.pointerCursor = r, this._currentLink.state.isHovered && this._element.classList.toggle("xterm-cursor-pointer", r));
      } }, underline: { get: () => this._currentLink?.state?.decorations.underline, set: (r) => {
        this._currentLink?.state && this._currentLink?.state?.decorations.underline !== r && (this._currentLink.state.decorations.underline = r, this._currentLink.state.isHovered && this._fireUnderlineEvent(e.link, r));
      } } }), this._linkCacheDisposables.push(this._renderService.onRenderedViewportChange((r) => {
        if (!this._currentLink) return;
        let n = r.start === 0 ? 0 : r.start + 1 + this._bufferService.buffer.ydisp, o = this._bufferService.buffer.ydisp + 1 + r.end;
        if (this._currentLink.link.range.start.y >= n && this._currentLink.link.range.end.y <= o && (this._clearCurrentLink(n, o), this._lastMouseEvent)) {
          let l = this._positionFromMouseEvent(this._lastMouseEvent, this._element, this._mouseService);
          l && this._askForLink(l, false);
        }
      })));
    }
    _linkHover(e, i, r) {
      this._currentLink?.state && (this._currentLink.state.isHovered = true, this._currentLink.state.decorations.underline && this._fireUnderlineEvent(i, true), this._currentLink.state.decorations.pointerCursor && e.classList.add("xterm-cursor-pointer")), i.hover && i.hover(r, i.text);
    }
    _fireUnderlineEvent(e, i) {
      let r = e.range, n = this._bufferService.buffer.ydisp, o = this._createLinkUnderlineEvent(r.start.x - 1, r.start.y - n - 1, r.end.x, r.end.y - n - 1, void 0);
      (i ? this._onShowLinkUnderline : this._onHideLinkUnderline).fire(o);
    }
    _linkLeave(e, i, r) {
      this._currentLink?.state && (this._currentLink.state.isHovered = false, this._currentLink.state.decorations.underline && this._fireUnderlineEvent(i, false), this._currentLink.state.decorations.pointerCursor && e.classList.remove("xterm-cursor-pointer")), i.leave && i.leave(r, i.text);
    }
    _linkAtPosition(e, i) {
      let r = e.range.start.y * this._bufferService.cols + e.range.start.x, n = e.range.end.y * this._bufferService.cols + e.range.end.x, o = i.y * this._bufferService.cols + i.x;
      return r <= o && o <= n;
    }
    _positionFromMouseEvent(e, i, r) {
      let n = r.getCoords(e, i, this._bufferService.cols, this._bufferService.rows);
      if (n) return { x: n[0], y: n[1] + this._bufferService.buffer.ydisp };
    }
    _createLinkUnderlineEvent(e, i, r, n, o) {
      return { x1: e, y1: i, x2: r, y2: n, cols: this._bufferService.cols, fg: o };
    }
  };
  hi = M2([S2(1, Dt), S2(2, ce), S2(3, F2), S2(4, lr)], hi);
  function Ec(s15, t2) {
    return s15.text === t2.text && s15.range.start.x === t2.range.start.x && s15.range.start.y === t2.range.start.y && s15.range.end.x === t2.range.end.x && s15.range.end.y === t2.range.end.y;
  }
  var yn = class extends Sn {
    constructor(e = {}) {
      super(e);
      this._linkifier = this._register(new ye());
      this.browser = tn;
      this._keyDownHandled = false;
      this._keyDownSeen = false;
      this._keyPressHandled = false;
      this._unprocessedDeadKey = false;
      this._accessibilityManager = this._register(new ye());
      this._onCursorMove = this._register(new v2());
      this.onCursorMove = this._onCursorMove.event;
      this._onKey = this._register(new v2());
      this.onKey = this._onKey.event;
      this._onRender = this._register(new v2());
      this.onRender = this._onRender.event;
      this._onSelectionChange = this._register(new v2());
      this.onSelectionChange = this._onSelectionChange.event;
      this._onTitleChange = this._register(new v2());
      this.onTitleChange = this._onTitleChange.event;
      this._onBell = this._register(new v2());
      this.onBell = this._onBell.event;
      this._onFocus = this._register(new v2());
      this._onBlur = this._register(new v2());
      this._onA11yCharEmitter = this._register(new v2());
      this._onA11yTabEmitter = this._register(new v2());
      this._onWillOpen = this._register(new v2());
      this._setup(), this._decorationService = this._instantiationService.createInstance(Tn), this._instantiationService.setService(Be, this._decorationService), this._linkProviderService = this._instantiationService.createInstance(Qr), this._instantiationService.setService(lr, this._linkProviderService), this._linkProviderService.registerLinkProvider(this._instantiationService.createInstance(wt)), this._register(this._inputHandler.onRequestBell(() => this._onBell.fire())), this._register(this._inputHandler.onRequestRefreshRows((i) => this.refresh(i?.start ?? 0, i?.end ?? this.rows - 1))), this._register(this._inputHandler.onRequestSendFocus(() => this._reportFocus())), this._register(this._inputHandler.onRequestReset(() => this.reset())), this._register(this._inputHandler.onRequestWindowsOptionsReport((i) => this._reportWindowsOptions(i))), this._register(this._inputHandler.onColor((i) => this._handleColorEvent(i))), this._register($2.forward(this._inputHandler.onCursorMove, this._onCursorMove)), this._register($2.forward(this._inputHandler.onTitleChange, this._onTitleChange)), this._register($2.forward(this._inputHandler.onA11yChar, this._onA11yCharEmitter)), this._register($2.forward(this._inputHandler.onA11yTab, this._onA11yTabEmitter)), this._register(this._bufferService.onResize((i) => this._afterResize(i.cols, i.rows))), this._register(C(() => {
        this._customKeyEventHandler = void 0, this.element?.parentNode?.removeChild(this.element);
      }));
    }
    get linkifier() {
      return this._linkifier.value;
    }
    get onFocus() {
      return this._onFocus.event;
    }
    get onBlur() {
      return this._onBlur.event;
    }
    get onA11yChar() {
      return this._onA11yCharEmitter.event;
    }
    get onA11yTab() {
      return this._onA11yTabEmitter.event;
    }
    get onWillOpen() {
      return this._onWillOpen.event;
    }
    _handleColorEvent(e) {
      if (this._themeService) for (let i of e) {
        let r, n = "";
        switch (i.index) {
          case 256:
            r = "foreground", n = "10";
            break;
          case 257:
            r = "background", n = "11";
            break;
          case 258:
            r = "cursor", n = "12";
            break;
          default:
            r = "ansi", n = "4;" + i.index;
        }
        switch (i.type) {
          case 0:
            let o = U.toColorRGB(r === "ansi" ? this._themeService.colors.ansi[i.index] : this._themeService.colors[r]);
            this.coreService.triggerDataEvent(`${b2.ESC}]${n};${ml(o)}${fs.ST}`);
            break;
          case 1:
            if (r === "ansi") this._themeService.modifyColors((l) => l.ansi[i.index] = j.toColor(...i.color));
            else {
              let l = r;
              this._themeService.modifyColors((a) => a[l] = j.toColor(...i.color));
            }
            break;
          case 2:
            this._themeService.restoreColor(i.index);
            break;
        }
      }
    }
    _setup() {
      super._setup(), this._customKeyEventHandler = void 0;
    }
    get buffer() {
      return this.buffers.active;
    }
    focus() {
      this.textarea && this.textarea.focus({ preventScroll: true });
    }
    _handleScreenReaderModeOptionChange(e) {
      e ? !this._accessibilityManager.value && this._renderService && (this._accessibilityManager.value = this._instantiationService.createInstance(Tt, this)) : this._accessibilityManager.clear();
    }
    _handleTextAreaFocus(e) {
      this.coreService.decPrivateModes.sendFocus && this.coreService.triggerDataEvent(b2.ESC + "[I"), this.element.classList.add("focus"), this._showCursor(), this._onFocus.fire();
    }
    blur() {
      return this.textarea?.blur();
    }
    _handleTextAreaBlur() {
      this.textarea.value = "", this.refresh(this.buffer.y, this.buffer.y), this.coreService.decPrivateModes.sendFocus && this.coreService.triggerDataEvent(b2.ESC + "[O"), this.element.classList.remove("focus"), this._onBlur.fire();
    }
    _syncTextArea() {
      if (!this.textarea || !this.buffer.isCursorInViewport || this._compositionHelper.isComposing || !this._renderService) return;
      let e = this.buffer.ybase + this.buffer.y, i = this.buffer.lines.get(e);
      if (!i) return;
      let r = Math.min(this.buffer.x, this.cols - 1), n = this._renderService.dimensions.css.cell.height, o = i.getWidth(r), l = this._renderService.dimensions.css.cell.width * o, a = this.buffer.y * this._renderService.dimensions.css.cell.height, u = r * this._renderService.dimensions.css.cell.width;
      this.textarea.style.left = u + "px", this.textarea.style.top = a + "px", this.textarea.style.width = l + "px", this.textarea.style.height = n + "px", this.textarea.style.lineHeight = n + "px", this.textarea.style.zIndex = "-5";
    }
    _initGlobal() {
      this._bindKeys(), this._register(L(this.element, "copy", (i) => {
        this.hasSelection() && Vs(i, this._selectionService);
      }));
      let e = (i) => qs(i, this.textarea, this.coreService, this.optionsService);
      this._register(L(this.textarea, "paste", e)), this._register(L(this.element, "paste", e)), Ss ? this._register(L(this.element, "mousedown", (i) => {
        i.button === 2 && Pn(i, this.textarea, this.screenElement, this._selectionService, this.options.rightClickSelectsWord);
      })) : this._register(L(this.element, "contextmenu", (i) => {
        Pn(i, this.textarea, this.screenElement, this._selectionService, this.options.rightClickSelectsWord);
      })), Bi && this._register(L(this.element, "auxclick", (i) => {
        i.button === 1 && Mn(i, this.textarea, this.screenElement);
      }));
    }
    _bindKeys() {
      this._register(L(this.textarea, "keyup", (e) => this._keyUp(e), true)), this._register(L(this.textarea, "keydown", (e) => this._keyDown(e), true)), this._register(L(this.textarea, "keypress", (e) => this._keyPress(e), true)), this._register(L(this.textarea, "compositionstart", () => this._compositionHelper.compositionstart())), this._register(L(this.textarea, "compositionupdate", (e) => this._compositionHelper.compositionupdate(e))), this._register(L(this.textarea, "compositionend", () => this._compositionHelper.compositionend())), this._register(L(this.textarea, "input", (e) => this._inputEvent(e), true)), this._register(this.onRender(() => this._compositionHelper.updateCompositionElements()));
    }
    open(e) {
      if (!e) throw new Error("Terminal requires a parent element.");
      if (e.isConnected || this._logService.debug("Terminal.open was called on an element that was not attached to the DOM"), this.element?.ownerDocument.defaultView && this._coreBrowserService) {
        this.element.ownerDocument.defaultView !== this._coreBrowserService.window && (this._coreBrowserService.window = this.element.ownerDocument.defaultView);
        return;
      }
      this._document = e.ownerDocument, this.options.documentOverride && this.options.documentOverride instanceof Document && (this._document = this.optionsService.rawOptions.documentOverride), this.element = this._document.createElement("div"), this.element.dir = "ltr", this.element.classList.add("terminal"), this.element.classList.add("xterm"), e.appendChild(this.element);
      let i = this._document.createDocumentFragment();
      this._viewportElement = this._document.createElement("div"), this._viewportElement.classList.add("xterm-viewport"), i.appendChild(this._viewportElement), this.screenElement = this._document.createElement("div"), this.screenElement.classList.add("xterm-screen"), this._register(L(this.screenElement, "mousemove", (o) => this.updateCursorStyle(o))), this._helperContainer = this._document.createElement("div"), this._helperContainer.classList.add("xterm-helpers"), this.screenElement.appendChild(this._helperContainer), i.appendChild(this.screenElement);
      let r = this.textarea = this._document.createElement("textarea");
      this.textarea.classList.add("xterm-helper-textarea"), this.textarea.setAttribute("aria-label", mi.get()), Ts || this.textarea.setAttribute("aria-multiline", "false"), this.textarea.setAttribute("autocorrect", "off"), this.textarea.setAttribute("autocapitalize", "off"), this.textarea.setAttribute("spellcheck", "false"), this.textarea.tabIndex = 0, this._register(this.optionsService.onSpecificOptionChange("disableStdin", () => r.readOnly = this.optionsService.rawOptions.disableStdin)), this.textarea.readOnly = this.optionsService.rawOptions.disableStdin, this._coreBrowserService = this._register(this._instantiationService.createInstance(Jr, this.textarea, e.ownerDocument.defaultView ?? window, this._document ?? typeof window < "u" ? window.document : null)), this._instantiationService.setService(ae, this._coreBrowserService), this._register(L(this.textarea, "focus", (o) => this._handleTextAreaFocus(o))), this._register(L(this.textarea, "blur", () => this._handleTextAreaBlur())), this._helperContainer.appendChild(this.textarea), this._charSizeService = this._instantiationService.createInstance(jt, this._document, this._helperContainer), this._instantiationService.setService(nt, this._charSizeService), this._themeService = this._instantiationService.createInstance(ti), this._instantiationService.setService(Re, this._themeService), this._characterJoinerService = this._instantiationService.createInstance(ct), this._instantiationService.setService(or, this._characterJoinerService), this._renderService = this._register(this._instantiationService.createInstance(Qt, this.rows, this.screenElement)), this._instantiationService.setService(ce, this._renderService), this._register(this._renderService.onRenderedViewportChange((o) => this._onRender.fire(o))), this.onResize((o) => this._renderService.resize(o.cols, o.rows)), this._compositionView = this._document.createElement("div"), this._compositionView.classList.add("composition-view"), this._compositionHelper = this._instantiationService.createInstance($t, this.textarea, this._compositionView), this._helperContainer.appendChild(this._compositionView), this._mouseService = this._instantiationService.createInstance(Xt), this._instantiationService.setService(Dt, this._mouseService);
      let n = this._linkifier.value = this._register(this._instantiationService.createInstance(hi, this.screenElement));
      this.element.appendChild(i);
      try {
        this._onWillOpen.fire(this.element);
      } catch {
      }
      this._renderService.hasRenderer() || this._renderService.setRenderer(this._createRenderer()), this._register(this.onCursorMove(() => {
        this._renderService.handleCursorMove(), this._syncTextArea();
      })), this._register(this.onResize(() => this._renderService.handleResize(this.cols, this.rows))), this._register(this.onBlur(() => this._renderService.handleBlur())), this._register(this.onFocus(() => this._renderService.handleFocus())), this._viewport = this._register(this._instantiationService.createInstance(zt, this.element, this.screenElement)), this._register(this._viewport.onRequestScrollLines((o) => {
        super.scrollLines(o, false), this.refresh(0, this.rows - 1);
      })), this._selectionService = this._register(this._instantiationService.createInstance(ei, this.element, this.screenElement, n)), this._instantiationService.setService(Qs, this._selectionService), this._register(this._selectionService.onRequestScrollLines((o) => this.scrollLines(o.amount, o.suppressScrollEvent))), this._register(this._selectionService.onSelectionChange(() => this._onSelectionChange.fire())), this._register(this._selectionService.onRequestRedraw((o) => this._renderService.handleSelectionChanged(o.start, o.end, o.columnSelectMode))), this._register(this._selectionService.onLinuxMouseSelection((o) => {
        this.textarea.value = o, this.textarea.focus(), this.textarea.select();
      })), this._register($2.any(this._onScroll.event, this._inputHandler.onScroll)(() => {
        this._selectionService.refresh(), this._viewport?.queueSync();
      })), this._register(this._instantiationService.createInstance(Gt, this.screenElement)), this._register(L(this.element, "mousedown", (o) => this._selectionService.handleMouseDown(o))), this.coreMouseService.areMouseEventsActive ? (this._selectionService.disable(), this.element.classList.add("enable-mouse-events")) : this._selectionService.enable(), this.options.screenReaderMode && (this._accessibilityManager.value = this._instantiationService.createInstance(Tt, this)), this._register(this.optionsService.onSpecificOptionChange("screenReaderMode", (o) => this._handleScreenReaderModeOptionChange(o))), this.options.overviewRuler.width && (this._overviewRulerRenderer = this._register(this._instantiationService.createInstance(bt, this._viewportElement, this.screenElement))), this.optionsService.onSpecificOptionChange("overviewRuler", (o) => {
        !this._overviewRulerRenderer && o && this._viewportElement && this.screenElement && (this._overviewRulerRenderer = this._register(this._instantiationService.createInstance(bt, this._viewportElement, this.screenElement)));
      }), this._charSizeService.measure(), this.refresh(0, this.rows - 1), this._initGlobal(), this.bindMouse();
    }
    _createRenderer() {
      return this._instantiationService.createInstance(Yt, this, this._document, this.element, this.screenElement, this._viewportElement, this._helperContainer, this.linkifier);
    }
    bindMouse() {
      let e = this, i = this.element;
      function r(l) {
        let a = e._mouseService.getMouseReportCoords(l, e.screenElement);
        if (!a) return false;
        let u, h2;
        switch (l.overrideType || l.type) {
          case "mousemove":
            h2 = 32, l.buttons === void 0 ? (u = 3, l.button !== void 0 && (u = l.button < 3 ? l.button : 3)) : u = l.buttons & 1 ? 0 : l.buttons & 4 ? 1 : l.buttons & 2 ? 2 : 3;
            break;
          case "mouseup":
            h2 = 0, u = l.button < 3 ? l.button : 3;
            break;
          case "mousedown":
            h2 = 1, u = l.button < 3 ? l.button : 3;
            break;
          case "wheel":
            if (e._customWheelEventHandler && e._customWheelEventHandler(l) === false) return false;
            let c = l.deltaY;
            if (c === 0 || e.coreMouseService.consumeWheelEvent(l, e._renderService?.dimensions?.device?.cell?.height, e._coreBrowserService?.dpr) === 0) return false;
            h2 = c < 0 ? 0 : 1, u = 4;
            break;
          default:
            return false;
        }
        return h2 === void 0 || u === void 0 || u > 4 ? false : e.coreMouseService.triggerMouseEvent({ col: a.col, row: a.row, x: a.x, y: a.y, button: u, action: h2, ctrl: l.ctrlKey, alt: l.altKey, shift: l.shiftKey });
      }
      let n = { mouseup: null, wheel: null, mousedrag: null, mousemove: null }, o = { mouseup: (l) => (r(l), l.buttons || (this._document.removeEventListener("mouseup", n.mouseup), n.mousedrag && this._document.removeEventListener("mousemove", n.mousedrag)), this.cancel(l)), wheel: (l) => (r(l), this.cancel(l, true)), mousedrag: (l) => {
        l.buttons && r(l);
      }, mousemove: (l) => {
        l.buttons || r(l);
      } };
      this._register(this.coreMouseService.onProtocolChange((l) => {
        l ? (this.optionsService.rawOptions.logLevel === "debug" && this._logService.debug("Binding to mouse events:", this.coreMouseService.explainEvents(l)), this.element.classList.add("enable-mouse-events"), this._selectionService.disable()) : (this._logService.debug("Unbinding from mouse events."), this.element.classList.remove("enable-mouse-events"), this._selectionService.enable()), l & 8 ? n.mousemove || (i.addEventListener("mousemove", o.mousemove), n.mousemove = o.mousemove) : (i.removeEventListener("mousemove", n.mousemove), n.mousemove = null), l & 16 ? n.wheel || (i.addEventListener("wheel", o.wheel, { passive: false }), n.wheel = o.wheel) : (i.removeEventListener("wheel", n.wheel), n.wheel = null), l & 2 ? n.mouseup || (n.mouseup = o.mouseup) : (this._document.removeEventListener("mouseup", n.mouseup), n.mouseup = null), l & 4 ? n.mousedrag || (n.mousedrag = o.mousedrag) : (this._document.removeEventListener("mousemove", n.mousedrag), n.mousedrag = null);
      })), this.coreMouseService.activeProtocol = this.coreMouseService.activeProtocol, this._register(L(i, "mousedown", (l) => {
        if (l.preventDefault(), this.focus(), !(!this.coreMouseService.areMouseEventsActive || this._selectionService.shouldForceSelection(l))) return r(l), n.mouseup && this._document.addEventListener("mouseup", n.mouseup), n.mousedrag && this._document.addEventListener("mousemove", n.mousedrag), this.cancel(l);
      })), this._register(L(i, "wheel", (l) => {
        if (!n.wheel) {
          if (this._customWheelEventHandler && this._customWheelEventHandler(l) === false) return false;
          if (!this.buffer.hasScrollback) {
            if (l.deltaY === 0) return false;
            if (e.coreMouseService.consumeWheelEvent(l, e._renderService?.dimensions?.device?.cell?.height, e._coreBrowserService?.dpr) === 0) return this.cancel(l, true);
            let h2 = b2.ESC + (this.coreService.decPrivateModes.applicationCursorKeys ? "O" : "[") + (l.deltaY < 0 ? "A" : "B");
            return this.coreService.triggerDataEvent(h2, true), this.cancel(l, true);
          }
        }
      }, { passive: false }));
    }
    refresh(e, i) {
      this._renderService?.refreshRows(e, i);
    }
    updateCursorStyle(e) {
      this._selectionService?.shouldColumnSelect(e) ? this.element.classList.add("column-select") : this.element.classList.remove("column-select");
    }
    _showCursor() {
      this.coreService.isCursorInitialized || (this.coreService.isCursorInitialized = true, this.refresh(this.buffer.y, this.buffer.y));
    }
    scrollLines(e, i) {
      this._viewport ? this._viewport.scrollLines(e) : super.scrollLines(e, i), this.refresh(0, this.rows - 1);
    }
    scrollPages(e) {
      this.scrollLines(e * (this.rows - 1));
    }
    scrollToTop() {
      this.scrollLines(-this._bufferService.buffer.ydisp);
    }
    scrollToBottom(e) {
      e && this._viewport ? this._viewport.scrollToLine(this.buffer.ybase, true) : this.scrollLines(this._bufferService.buffer.ybase - this._bufferService.buffer.ydisp);
    }
    scrollToLine(e) {
      let i = e - this._bufferService.buffer.ydisp;
      i !== 0 && this.scrollLines(i);
    }
    paste(e) {
      Cn(e, this.textarea, this.coreService, this.optionsService);
    }
    attachCustomKeyEventHandler(e) {
      this._customKeyEventHandler = e;
    }
    attachCustomWheelEventHandler(e) {
      this._customWheelEventHandler = e;
    }
    registerLinkProvider(e) {
      return this._linkProviderService.registerLinkProvider(e);
    }
    registerCharacterJoiner(e) {
      if (!this._characterJoinerService) throw new Error("Terminal must be opened first");
      let i = this._characterJoinerService.register(e);
      return this.refresh(0, this.rows - 1), i;
    }
    deregisterCharacterJoiner(e) {
      if (!this._characterJoinerService) throw new Error("Terminal must be opened first");
      this._characterJoinerService.deregister(e) && this.refresh(0, this.rows - 1);
    }
    get markers() {
      return this.buffer.markers;
    }
    registerMarker(e) {
      return this.buffer.addMarker(this.buffer.ybase + this.buffer.y + e);
    }
    registerDecoration(e) {
      return this._decorationService.registerDecoration(e);
    }
    hasSelection() {
      return this._selectionService ? this._selectionService.hasSelection : false;
    }
    select(e, i, r) {
      this._selectionService.setSelection(e, i, r);
    }
    getSelection() {
      return this._selectionService ? this._selectionService.selectionText : "";
    }
    getSelectionPosition() {
      if (!(!this._selectionService || !this._selectionService.hasSelection)) return { start: { x: this._selectionService.selectionStart[0], y: this._selectionService.selectionStart[1] }, end: { x: this._selectionService.selectionEnd[0], y: this._selectionService.selectionEnd[1] } };
    }
    clearSelection() {
      this._selectionService?.clearSelection();
    }
    selectAll() {
      this._selectionService?.selectAll();
    }
    selectLines(e, i) {
      this._selectionService?.selectLines(e, i);
    }
    _keyDown(e) {
      if (this._keyDownHandled = false, this._keyDownSeen = true, this._customKeyEventHandler && this._customKeyEventHandler(e) === false) return false;
      let i = this.browser.isMac && this.options.macOptionIsMeta && e.altKey;
      if (!i && !this._compositionHelper.keydown(e)) return this.options.scrollOnUserInput && this.buffer.ybase !== this.buffer.ydisp && this.scrollToBottom(true), false;
      !i && (e.key === "Dead" || e.key === "AltGraph") && (this._unprocessedDeadKey = true);
      let r = Il(e, this.coreService.decPrivateModes.applicationCursorKeys, this.browser.isMac, this.options.macOptionIsMeta);
      if (this.updateCursorStyle(e), r.type === 3 || r.type === 2) {
        let n = this.rows - 1;
        return this.scrollLines(r.type === 2 ? -n : n), this.cancel(e, true);
      }
      if (r.type === 1 && this.selectAll(), this._isThirdLevelShift(this.browser, e) || (r.cancel && this.cancel(e, true), !r.key) || e.key && !e.ctrlKey && !e.altKey && !e.metaKey && e.key.length === 1 && e.key.charCodeAt(0) >= 65 && e.key.charCodeAt(0) <= 90) return true;
      if (this._unprocessedDeadKey) return this._unprocessedDeadKey = false, true;
      if ((r.key === b2.ETX || r.key === b2.CR) && (this.textarea.value = ""), this._onKey.fire({ key: r.key, domEvent: e }), this._showCursor(), this.coreService.triggerDataEvent(r.key, true), !this.optionsService.rawOptions.screenReaderMode || e.altKey || e.ctrlKey) return this.cancel(e, true);
      this._keyDownHandled = true;
    }
    _isThirdLevelShift(e, i) {
      let r = e.isMac && !this.options.macOptionIsMeta && i.altKey && !i.ctrlKey && !i.metaKey || e.isWindows && i.altKey && i.ctrlKey && !i.metaKey || e.isWindows && i.getModifierState("AltGraph");
      return i.type === "keypress" ? r : r && (!i.keyCode || i.keyCode > 47);
    }
    _keyUp(e) {
      this._keyDownSeen = false, !(this._customKeyEventHandler && this._customKeyEventHandler(e) === false) && (Tc(e) || this.focus(), this.updateCursorStyle(e), this._keyPressHandled = false);
    }
    _keyPress(e) {
      let i;
      if (this._keyPressHandled = false, this._keyDownHandled || this._customKeyEventHandler && this._customKeyEventHandler(e) === false) return false;
      if (this.cancel(e), e.charCode) i = e.charCode;
      else if (e.which === null || e.which === void 0) i = e.keyCode;
      else if (e.which !== 0 && e.charCode !== 0) i = e.which;
      else return false;
      return !i || (e.altKey || e.ctrlKey || e.metaKey) && !this._isThirdLevelShift(this.browser, e) ? false : (i = String.fromCharCode(i), this._onKey.fire({ key: i, domEvent: e }), this._showCursor(), this.coreService.triggerDataEvent(i, true), this._keyPressHandled = true, this._unprocessedDeadKey = false, true);
    }
    _inputEvent(e) {
      if (e.data && e.inputType === "insertText" && (!e.composed || !this._keyDownSeen) && !this.optionsService.rawOptions.screenReaderMode) {
        if (this._keyPressHandled) return false;
        this._unprocessedDeadKey = false;
        let i = e.data;
        return this.coreService.triggerDataEvent(i, true), this.cancel(e), true;
      }
      return false;
    }
    resize(e, i) {
      if (e === this.cols && i === this.rows) {
        this._charSizeService && !this._charSizeService.hasValidSize && this._charSizeService.measure();
        return;
      }
      super.resize(e, i);
    }
    _afterResize(e, i) {
      this._charSizeService?.measure();
    }
    clear() {
      if (!(this.buffer.ybase === 0 && this.buffer.y === 0)) {
        this.buffer.clearAllMarkers(), this.buffer.lines.set(0, this.buffer.lines.get(this.buffer.ybase + this.buffer.y)), this.buffer.lines.length = 1, this.buffer.ydisp = 0, this.buffer.ybase = 0, this.buffer.y = 0;
        for (let e = 1; e < this.rows; e++) this.buffer.lines.push(this.buffer.getBlankLine(X));
        this._onScroll.fire({ position: this.buffer.ydisp }), this.refresh(0, this.rows - 1);
      }
    }
    reset() {
      this.options.rows = this.rows, this.options.cols = this.cols;
      let e = this._customKeyEventHandler;
      this._setup(), super.reset(), this._selectionService?.reset(), this._decorationService.reset(), this._customKeyEventHandler = e, this.refresh(0, this.rows - 1);
    }
    clearTextureAtlas() {
      this._renderService?.clearTextureAtlas();
    }
    _reportFocus() {
      this.element?.classList.contains("focus") ? this.coreService.triggerDataEvent(b2.ESC + "[I") : this.coreService.triggerDataEvent(b2.ESC + "[O");
    }
    _reportWindowsOptions(e) {
      if (this._renderService) switch (e) {
        case 0:
          let i = this._renderService.dimensions.css.canvas.width.toFixed(0), r = this._renderService.dimensions.css.canvas.height.toFixed(0);
          this.coreService.triggerDataEvent(`${b2.ESC}[4;${r};${i}t`);
          break;
        case 1:
          let n = this._renderService.dimensions.css.cell.width.toFixed(0), o = this._renderService.dimensions.css.cell.height.toFixed(0);
          this.coreService.triggerDataEvent(`${b2.ESC}[6;${o};${n}t`);
          break;
      }
    }
    cancel(e, i) {
      if (!(!this.options.cancelEvents && !i)) return e.preventDefault(), e.stopPropagation(), false;
    }
  };
  function Tc(s15) {
    return s15.keyCode === 16 || s15.keyCode === 17 || s15.keyCode === 18;
  }
  var xn = class {
    constructor() {
      this._addons = [];
    }
    dispose() {
      for (let t2 = this._addons.length - 1; t2 >= 0; t2--) this._addons[t2].instance.dispose();
    }
    loadAddon(t2, e) {
      let i = { instance: e, dispose: e.dispose, isDisposed: false };
      this._addons.push(i), e.dispose = () => this._wrappedAddonDispose(i), e.activate(t2);
    }
    _wrappedAddonDispose(t2) {
      if (t2.isDisposed) return;
      let e = -1;
      for (let i = 0; i < this._addons.length; i++) if (this._addons[i] === t2) {
        e = i;
        break;
      }
      if (e === -1) throw new Error("Could not dispose an addon that has not been loaded");
      t2.isDisposed = true, t2.dispose.apply(t2.instance), this._addons.splice(e, 1);
    }
  };
  var wn = class {
    constructor(t2) {
      this._line = t2;
    }
    get isWrapped() {
      return this._line.isWrapped;
    }
    get length() {
      return this._line.length;
    }
    getCell(t2, e) {
      if (!(t2 < 0 || t2 >= this._line.length)) return e ? (this._line.loadCell(t2, e), e) : this._line.loadCell(t2, new q());
    }
    translateToString(t2, e, i) {
      return this._line.translateToString(t2, e, i);
    }
  };
  var Ji = class {
    constructor(t2, e) {
      this._buffer = t2;
      this.type = e;
    }
    init(t2) {
      return this._buffer = t2, this;
    }
    get cursorY() {
      return this._buffer.y;
    }
    get cursorX() {
      return this._buffer.x;
    }
    get viewportY() {
      return this._buffer.ydisp;
    }
    get baseY() {
      return this._buffer.ybase;
    }
    get length() {
      return this._buffer.lines.length;
    }
    getLine(t2) {
      let e = this._buffer.lines.get(t2);
      if (e) return new wn(e);
    }
    getNullCell() {
      return new q();
    }
  };
  var Dn = class extends D2 {
    constructor(e) {
      super();
      this._core = e;
      this._onBufferChange = this._register(new v2());
      this.onBufferChange = this._onBufferChange.event;
      this._normal = new Ji(this._core.buffers.normal, "normal"), this._alternate = new Ji(this._core.buffers.alt, "alternate"), this._core.buffers.onBufferActivate(() => this._onBufferChange.fire(this.active));
    }
    get active() {
      if (this._core.buffers.active === this._core.buffers.normal) return this.normal;
      if (this._core.buffers.active === this._core.buffers.alt) return this.alternate;
      throw new Error("Active buffer is neither normal nor alternate");
    }
    get normal() {
      return this._normal.init(this._core.buffers.normal);
    }
    get alternate() {
      return this._alternate.init(this._core.buffers.alt);
    }
  };
  var Rn = class {
    constructor(t2) {
      this._core = t2;
    }
    registerCsiHandler(t2, e) {
      return this._core.registerCsiHandler(t2, (i) => e(i.toArray()));
    }
    addCsiHandler(t2, e) {
      return this.registerCsiHandler(t2, e);
    }
    registerDcsHandler(t2, e) {
      return this._core.registerDcsHandler(t2, (i, r) => e(i, r.toArray()));
    }
    addDcsHandler(t2, e) {
      return this.registerDcsHandler(t2, e);
    }
    registerEscHandler(t2, e) {
      return this._core.registerEscHandler(t2, e);
    }
    addEscHandler(t2, e) {
      return this.registerEscHandler(t2, e);
    }
    registerOscHandler(t2, e) {
      return this._core.registerOscHandler(t2, e);
    }
    addOscHandler(t2, e) {
      return this.registerOscHandler(t2, e);
    }
  };
  var Ln = class {
    constructor(t2) {
      this._core = t2;
    }
    register(t2) {
      this._core.unicodeService.register(t2);
    }
    get versions() {
      return this._core.unicodeService.versions;
    }
    get activeVersion() {
      return this._core.unicodeService.activeVersion;
    }
    set activeVersion(t2) {
      this._core.unicodeService.activeVersion = t2;
    }
  };
  var Ic = ["cols", "rows"];
  var Ue = 0;
  var Dl = class extends D2 {
    constructor(t2) {
      super(), this._core = this._register(new yn(t2)), this._addonManager = this._register(new xn()), this._publicOptions = { ...this._core.options };
      let e = (r) => this._core.options[r], i = (r, n) => {
        this._checkReadonlyOptions(r), this._core.options[r] = n;
      };
      for (let r in this._core.options) {
        let n = { get: e.bind(this, r), set: i.bind(this, r) };
        Object.defineProperty(this._publicOptions, r, n);
      }
    }
    _checkReadonlyOptions(t2) {
      if (Ic.includes(t2)) throw new Error(`Option "${t2}" can only be set in the constructor`);
    }
    _checkProposedApi() {
      if (!this._core.optionsService.rawOptions.allowProposedApi) throw new Error("You must set the allowProposedApi option to true to use proposed API");
    }
    get onBell() {
      return this._core.onBell;
    }
    get onBinary() {
      return this._core.onBinary;
    }
    get onCursorMove() {
      return this._core.onCursorMove;
    }
    get onData() {
      return this._core.onData;
    }
    get onKey() {
      return this._core.onKey;
    }
    get onLineFeed() {
      return this._core.onLineFeed;
    }
    get onRender() {
      return this._core.onRender;
    }
    get onResize() {
      return this._core.onResize;
    }
    get onScroll() {
      return this._core.onScroll;
    }
    get onSelectionChange() {
      return this._core.onSelectionChange;
    }
    get onTitleChange() {
      return this._core.onTitleChange;
    }
    get onWriteParsed() {
      return this._core.onWriteParsed;
    }
    get element() {
      return this._core.element;
    }
    get parser() {
      return this._parser || (this._parser = new Rn(this._core)), this._parser;
    }
    get unicode() {
      return this._checkProposedApi(), new Ln(this._core);
    }
    get textarea() {
      return this._core.textarea;
    }
    get rows() {
      return this._core.rows;
    }
    get cols() {
      return this._core.cols;
    }
    get buffer() {
      return this._buffer || (this._buffer = this._register(new Dn(this._core))), this._buffer;
    }
    get markers() {
      return this._checkProposedApi(), this._core.markers;
    }
    get modes() {
      let t2 = this._core.coreService.decPrivateModes, e = "none";
      switch (this._core.coreMouseService.activeProtocol) {
        case "X10":
          e = "x10";
          break;
        case "VT200":
          e = "vt200";
          break;
        case "DRAG":
          e = "drag";
          break;
        case "ANY":
          e = "any";
          break;
      }
      return { applicationCursorKeysMode: t2.applicationCursorKeys, applicationKeypadMode: t2.applicationKeypad, bracketedPasteMode: t2.bracketedPasteMode, insertMode: this._core.coreService.modes.insertMode, mouseTrackingMode: e, originMode: t2.origin, reverseWraparoundMode: t2.reverseWraparound, sendFocusMode: t2.sendFocus, synchronizedOutputMode: t2.synchronizedOutput, wraparoundMode: t2.wraparound };
    }
    get options() {
      return this._publicOptions;
    }
    set options(t2) {
      for (let e in t2) this._publicOptions[e] = t2[e];
    }
    blur() {
      this._core.blur();
    }
    focus() {
      this._core.focus();
    }
    input(t2, e = true) {
      this._core.input(t2, e);
    }
    resize(t2, e) {
      this._verifyIntegers(t2, e), this._core.resize(t2, e);
    }
    open(t2) {
      this._core.open(t2);
    }
    attachCustomKeyEventHandler(t2) {
      this._core.attachCustomKeyEventHandler(t2);
    }
    attachCustomWheelEventHandler(t2) {
      this._core.attachCustomWheelEventHandler(t2);
    }
    registerLinkProvider(t2) {
      return this._core.registerLinkProvider(t2);
    }
    registerCharacterJoiner(t2) {
      return this._checkProposedApi(), this._core.registerCharacterJoiner(t2);
    }
    deregisterCharacterJoiner(t2) {
      this._checkProposedApi(), this._core.deregisterCharacterJoiner(t2);
    }
    registerMarker(t2 = 0) {
      return this._verifyIntegers(t2), this._core.registerMarker(t2);
    }
    registerDecoration(t2) {
      return this._checkProposedApi(), this._verifyPositiveIntegers(t2.x ?? 0, t2.width ?? 0, t2.height ?? 0), this._core.registerDecoration(t2);
    }
    hasSelection() {
      return this._core.hasSelection();
    }
    select(t2, e, i) {
      this._verifyIntegers(t2, e, i), this._core.select(t2, e, i);
    }
    getSelection() {
      return this._core.getSelection();
    }
    getSelectionPosition() {
      return this._core.getSelectionPosition();
    }
    clearSelection() {
      this._core.clearSelection();
    }
    selectAll() {
      this._core.selectAll();
    }
    selectLines(t2, e) {
      this._verifyIntegers(t2, e), this._core.selectLines(t2, e);
    }
    dispose() {
      super.dispose();
    }
    scrollLines(t2) {
      this._verifyIntegers(t2), this._core.scrollLines(t2);
    }
    scrollPages(t2) {
      this._verifyIntegers(t2), this._core.scrollPages(t2);
    }
    scrollToTop() {
      this._core.scrollToTop();
    }
    scrollToBottom() {
      this._core.scrollToBottom();
    }
    scrollToLine(t2) {
      this._verifyIntegers(t2), this._core.scrollToLine(t2);
    }
    clear() {
      this._core.clear();
    }
    write(t2, e) {
      this._core.write(t2, e);
    }
    writeln(t2, e) {
      this._core.write(t2), this._core.write(`\r
`, e);
    }
    paste(t2) {
      this._core.paste(t2);
    }
    refresh(t2, e) {
      this._verifyIntegers(t2, e), this._core.refresh(t2, e);
    }
    reset() {
      this._core.reset();
    }
    clearTextureAtlas() {
      this._core.clearTextureAtlas();
    }
    loadAddon(t2) {
      this._addonManager.loadAddon(this, t2);
    }
    static get strings() {
      return { get promptLabel() {
        return mi.get();
      }, set promptLabel(t2) {
        mi.set(t2);
      }, get tooMuchOutput() {
        return _i.get();
      }, set tooMuchOutput(t2) {
        _i.set(t2);
      } };
    }
    _verifyIntegers(...t2) {
      for (Ue of t2) if (Ue === 1 / 0 || isNaN(Ue) || Ue % 1 !== 0) throw new Error("This API only accepts integers");
    }
    _verifyPositiveIntegers(...t2) {
      for (Ue of t2) if (Ue && (Ue === 1 / 0 || isNaN(Ue) || Ue % 1 !== 0 || Ue < 0)) throw new Error("This API only accepts positive integers");
    }
  };

  // src/panel/views/terminal-view.ts
  function resolveModuleExport(mod, exportName) {
    if (!mod || typeof mod !== "object") return void 0;
    const rec = mod;
    if (typeof rec[exportName] === "function") {
      return rec[exportName];
    }
    const defKey = "default";
    const defVal = rec[defKey];
    if (defVal && typeof defVal === "object") {
      const defRec = defVal;
      if (typeof defRec[exportName] === "function") {
        return defRec[exportName];
      }
    }
    return void 0;
  }
  var TerminalCtor = resolveModuleExport(xterm_exports, "Terminal");
  var SerializeAddonCtor = resolveModuleExport(addon_serialize_exports, "SerializeAddon");
  var SHELL_PRESETS = [
    { label: "/bin/sh", command: ["/bin/sh"] },
    { label: "/bin/bash", command: ["/bin/bash"] },
    { label: "sh", command: ["sh"] },
    { label: "ash", command: ["ash"] }
  ];
  function readCssToken(style, token) {
    const val = style.getPropertyValue(token).trim();
    return val.length > 0 ? val : void 0;
  }
  function resolveColorForXterm(tokenValue) {
    if (!tokenValue) return void 0;
    return tokenValue;
  }
  function buildXtermThemeFromOrca() {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
      return {};
    }
    const style = getComputedStyle(document.documentElement);
    const bg = resolveColorForXterm(readCssToken(style, "--orca-background"));
    const fg = resolveColorForXterm(readCssToken(style, "--orca-foreground"));
    const primary = resolveColorForXterm(readCssToken(style, "--orca-primary"));
    const accent = resolveColorForXterm(readCssToken(style, "--orca-accent"));
    const mutedFg = resolveColorForXterm(readCssToken(style, "--orca-muted-foreground"));
    const destructive = resolveColorForXterm(readCssToken(style, "--orca-destructive"));
    const ready = resolveColorForXterm(readCssToken(style, "--k8s-status-ready"));
    const progressing = resolveColorForXterm(readCssToken(style, "--k8s-status-progressing"));
    const warning = resolveColorForXterm(readCssToken(style, "--k8s-status-warning"));
    return {
      ...bg ? { background: bg } : {},
      ...fg ? { foreground: fg } : {},
      ...primary ? { cursor: primary, selectionBackground: accent ?? primary } : {},
      ...bg ? { cursorAccent: bg } : {},
      ...destructive ? { red: destructive, brightRed: destructive } : {},
      ...ready ? { green: ready, brightGreen: ready } : {},
      ...warning ? { yellow: warning, brightYellow: warning } : {},
      ...progressing ? { blue: progressing, brightBlue: progressing, cyan: progressing } : {},
      ...mutedFg ? { brightBlack: mutedFg } : {},
      ...fg ? { white: fg, brightWhite: fg } : {}
    };
  }
  function readXtermTypography() {
    const defaults = {
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
      fontSize: 12,
      lineHeight: 1.4
    };
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
      return defaults;
    }
    const style = getComputedStyle(document.documentElement);
    const fontFamily = readCssToken(style, "--k8s-code-font") || readCssToken(style, "--orca-font-mono") || defaults.fontFamily;
    const rawSize = readCssToken(style, "--k8s-code-size");
    const parsedSize = rawSize ? Number.parseFloat(rawSize) : Number.NaN;
    const rawLh = readCssToken(style, "--k8s-code-line-height");
    const parsedLh = rawLh ? Number.parseFloat(rawLh) : Number.NaN;
    return {
      fontFamily,
      fontSize: Number.isFinite(parsedSize) && parsedSize >= 8 && parsedSize <= 32 ? parsedSize : defaults.fontSize,
      lineHeight: Number.isFinite(parsedLh) && parsedLh >= 1 && parsedLh <= 2.4 ? parsedLh : defaults.lineHeight
    };
  }
  var TerminalView = class {
    element;
    bridge;
    toasts;
    getLocale;
    onSessionCountChange;
    sessions = /* @__PURE__ */ new Map();
    activeSessionId = null;
    targetNode = null;
    containers = [];
    selectedContainer = "";
    selectedShellIdx = 0;
    readOnlyMode = false;
    starting = false;
    resizeObserver = null;
    stageEl = null;
    constructor(options) {
      this.bridge = options.bridge;
      this.toasts = options.toasts;
      this.getLocale = options.getLocale;
      this.onSessionCountChange = options.onSessionCountChange;
      this.element = h("div", { className: "k8s-terminal-view" });
      this.render();
    }
    activeCount() {
      let count = 0;
      for (const s15 of this.sessions.values()) {
        if (s15.dto.status === "connected" || s15.dto.status === "connecting") {
          count += 1;
        }
      }
      return count;
    }
    getSessionIds() {
      return [...this.sessions.keys()];
    }
    getActiveSessionId() {
      return this.activeSessionId;
    }
    setReadOnlyMode(readOnly) {
      if (this.readOnlyMode === readOnly) return;
      this.readOnlyMode = readOnly;
      this.render();
    }
    syncTheme() {
      const theme = buildXtermThemeFromOrca();
      for (const s15 of this.sessions.values()) {
        if (s15.terminal) {
          s15.terminal.options.theme = theme;
        }
      }
    }
    syncTypography() {
      const typo = readXtermTypography();
      for (const s15 of this.sessions.values()) {
        if (s15.terminal) {
          s15.terminal.options.fontFamily = typo.fontFamily;
          s15.terminal.options.fontSize = typo.fontSize;
          s15.terminal.options.lineHeight = typo.lineHeight;
        }
      }
      this.fitActiveSession();
    }
    async openForPod(node, autoStart = true) {
      this.targetNode = node;
      this.containers = [];
      this.selectedContainer = "";
      this.render();
      await this.syncExistingSessions(node.context);
      const targetsRes = await this.bridge.op(
        {
          op: "logs.targets",
          context: node.context,
          namespace: node.namespace,
          params: {
            context: node.context,
            resource: node.resource
          }
        },
        { scope: `terminal:targets:${node.id}` }
      );
      if (!targetsRes.stale && targetsRes.response.ok) {
        const podOpt = targetsRes.response.data.pods[0];
        if (podOpt) {
          this.containers = podOpt.containers;
          this.selectedContainer = podOpt.containers[0]?.name ?? "";
          if (podOpt.uid && node.resource && !node.resource.uid) {
            node.resource.uid = podOpt.uid;
          }
        }
      }
      const existing = [...this.sessions.values()].find(
        (s15) => s15.dto.status === "connected" && s15.dto.podName === (node.resource?.name ?? node.label) && s15.dto.namespace === (node.namespace ?? node.resource?.namespace ?? "default") && (!node.resource?.uid || s15.dto.podUid === node.resource.uid)
      );
      if (existing) {
        this.activeSessionId = existing.dto.sessionId;
        this.render();
        this.fitActiveSession();
        return;
      }
      this.render();
      if (autoStart && !this.readOnlyMode && this.selectedContainer) {
        await this.startNewSession();
      }
    }
    /**
     * Reattaches to any active worker-hosted terminal sessions (persisting across panel close/reopen).
     */
    async syncExistingSessions(context) {
      const res = await this.bridge.op(
        {
          op: "terminal.list",
          params: context ? { context } : {}
        },
        { scope: "terminal:list", bindEpoch: false }
      );
      if (res.stale || !res.response.ok) return;
      const list = Array.isArray(res.response.data?.sessions) ? res.response.data.sessions : [];
      const locale = this.getLocale();
      let changed = false;
      for (const dto of list) {
        if (this.sessions.has(dto.sessionId)) {
          const existing = this.sessions.get(dto.sessionId);
          existing.dto = dto;
          continue;
        }
        if (dto.status !== "connected" && dto.status !== "connecting") continue;
        const reRes = await this.bridge.op(
          {
            op: "terminal.reattach",
            params: { sessionId: dto.sessionId }
          },
          { scope: `terminal:reattach:${dto.sessionId}` }
        );
        if (reRes.stale || !reRes.response.ok) continue;
        const re2 = reRes.response.data;
        const attached = this.createAttachedSession(re2.session, re2.seq);
        if (re2.snapshot) {
          this.writeToSession(attached, re2.snapshot);
        }
        this.sessions.set(re2.session.sessionId, attached);
        if (!this.activeSessionId) {
          this.activeSessionId = re2.session.sessionId;
        }
        changed = true;
        this.toasts.show({
          message: t(locale, "terminal.reattached", `${re2.session.podName}/${re2.session.container}`),
          tone: "info",
          durationMs: 2500
        });
      }
      if (changed) {
        this.notifyCount();
        this.render();
        this.fitActiveSession();
      }
    }
    async startNewSession() {
      const locale = this.getLocale();
      if (this.readOnlyMode) {
        this.toasts.show({ message: t(locale, "terminal.readOnlyNotice"), tone: "warning" });
        return;
      }
      const node = this.targetNode;
      if (!node || !node.resource?.name || !this.selectedContainer) {
        return;
      }
      const podUid = node.resource.uid ?? "";
      if (!podUid) {
        this.toasts.show({ message: "Pod UID is required to start a terminal session.", tone: "error" });
        return;
      }
      this.starting = true;
      this.render();
      const preset = SHELL_PRESETS[this.selectedShellIdx] ?? SHELL_PRESETS[0];
      const dims = this.computeTargetDimensions();
      const res = await this.bridge.op(
        {
          op: "terminal.start",
          context: node.context,
          namespace: node.namespace,
          params: {
            context: node.context,
            namespace: node.namespace ?? node.resource.namespace ?? "default",
            podName: node.resource.name,
            podUid,
            container: this.selectedContainer,
            command: preset.command,
            cols: dims.cols,
            rows: dims.rows
          }
        },
        { scope: "terminal:start" }
      );
      this.starting = false;
      if (res.stale) {
        this.render();
        return;
      }
      if (!res.response.ok) {
        this.toasts.show({ message: res.response.error.message, tone: "error" });
        this.render();
        return;
      }
      const dto = res.response.data;
      const attached = this.createAttachedSession(dto, dto.seq);
      this.sessions.set(dto.sessionId, attached);
      this.activeSessionId = dto.sessionId;
      this.notifyCount();
      this.render();
      this.fitActiveSession();
      attached.terminal?.focus();
    }
    handleStreamEvent(payload) {
      if (payload.kind !== "terminal") return;
      const session = this.sessions.get(payload.streamId);
      if (!session) return;
      if (payload.seq <= session.lastSeq) return;
      session.lastSeq = payload.seq;
      session.dto.seq = payload.seq;
      if (typeof payload.text === "string" && payload.text.length > 0) {
        this.writeToSession(session, payload.text);
      }
      let statusChanged = false;
      if (payload.status === "closed" || payload.status === "error" || payload.done) {
        session.dto.status = payload.status === "error" ? "error" : "closed";
        if (payload.exitCode !== void 0) {
          session.dto.exitCode = payload.exitCode;
        }
        if (payload.error) {
          session.dto.error = payload.error;
        }
        statusChanged = true;
      }
      if (statusChanged) {
        const locale = this.getLocale();
        if (session.dto.exitCode !== void 0) {
          this.writeToSession(
            session,
            `\r
[${t(locale, "terminal.exitedWithCode", session.dto.exitCode)}]\r
`
          );
        } else if (session.dto.error) {
          this.writeToSession(session, `\r
[${session.dto.error}]\r
`);
        }
        this.notifyCount();
        this.render();
      }
    }
    async terminateSession(sessionId) {
      const locale = this.getLocale();
      const session = this.sessions.get(sessionId);
      if (!session) return;
      await this.bridge.op(
        {
          op: "terminal.close",
          params: { sessionId }
        },
        { scope: `terminal:close:${sessionId}`, bindEpoch: false }
      );
      this.disposeSessionUi(session);
      this.sessions.delete(sessionId);
      if (this.activeSessionId === sessionId) {
        const remaining = [...this.sessions.keys()];
        this.activeSessionId = remaining[remaining.length - 1] ?? null;
      }
      this.notifyCount();
      this.render();
      this.toasts.show({ message: t(locale, "terminal.terminated"), tone: "info", durationMs: 2e3 });
    }
    serializeActiveSession() {
      const active = this.activeSessionId ? this.sessions.get(this.activeSessionId) : void 0;
      if (!active) return "";
      if (active.serializeAddon) {
        try {
          return active.serializeAddon.serialize({ scrollback: 500 });
        } catch {
        }
      }
      return active.fallbackText;
    }
    sendManualInput(sessionId, data) {
      const session = this.sessions.get(sessionId);
      if (!session || session.dto.status !== "connected") return;
      session.inputChain = session.inputChain.then(async () => {
        await this.bridge.op(
          {
            op: "terminal.input",
            params: { sessionId, data }
          },
          { bindEpoch: true }
        );
      }).catch(() => {
      });
    }
    reset() {
      for (const session of this.sessions.values()) {
        this.disposeSessionUi(session);
      }
      this.sessions.clear();
      this.activeSessionId = null;
      this.notifyCount();
      this.render();
    }
    /**
     * Disposes local xterm DOM handles on panel close WITHOUT terminating worker sessions
     * so terminals persist and can reattach when the panel reopens.
     */
    dispose() {
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      for (const session of this.sessions.values()) {
        this.disposeSessionUi(session);
      }
      this.sessions.clear();
      this.activeSessionId = null;
    }
    createAttachedSession(dto, lastSeq) {
      const mountEl = h("div", { className: "k8s-terminal-mount" });
      const typo = readXtermTypography();
      const theme = buildXtermThemeFromOrca();
      let terminal = null;
      let serializeAddon = null;
      let fallbackEl = null;
      const record = {
        dto,
        lastSeq,
        terminal: null,
        serializeAddon: null,
        mountEl,
        fallbackEl: null,
        fallbackText: "",
        inputChain: Promise.resolve()
      };
      try {
        if (!TerminalCtor || !SerializeAddonCtor) {
          throw new Error("xterm constructor unavailable in current runtime");
        }
        terminal = new TerminalCtor({
          cols: dto.cols,
          rows: dto.rows,
          cursorBlink: true,
          scrollback: 3e3,
          convertEol: false,
          fontFamily: typo.fontFamily,
          fontSize: typo.fontSize,
          lineHeight: typo.lineHeight,
          theme
        });
        serializeAddon = new SerializeAddonCtor();
        terminal.loadAddon(serializeAddon);
        terminal.open(mountEl);
        terminal.onData((data) => {
          this.sendManualInput(dto.sessionId, data);
        });
        record.terminal = terminal;
        record.serializeAddon = serializeAddon;
      } catch {
        if (terminal) {
          try {
            terminal.dispose();
          } catch {
          }
        }
        clear(mountEl);
        fallbackEl = h("pre", { className: "k8s-terminal-fallback" }, "");
        mountEl.appendChild(fallbackEl);
        record.fallbackEl = fallbackEl;
      }
      return record;
    }
    writeToSession(session, text) {
      session.fallbackText += text;
      if (session.fallbackText.length > 256 * 1024) {
        session.fallbackText = session.fallbackText.slice(-256 * 1024);
      }
      if (session.terminal) {
        try {
          session.terminal.write(text);
        } catch {
        }
      }
      if (session.fallbackEl) {
        session.fallbackEl.textContent = session.fallbackText;
      }
    }
    disposeSessionUi(session) {
      if (session.resizeTimer) {
        clearTimeout(session.resizeTimer);
        session.resizeTimer = void 0;
      }
      if (session.terminal) {
        try {
          session.terminal.dispose();
        } catch {
        }
        session.terminal = null;
      }
      session.serializeAddon = null;
    }
    computeTargetDimensions() {
      const typo = readXtermTypography();
      const width = this.stageEl?.clientWidth ?? 0;
      const height = this.stageEl?.clientHeight ?? 0;
      if (width < 80 || height < 60) {
        return { cols: 80, rows: 24 };
      }
      const charW = Math.max(6, typo.fontSize * 0.62);
      const lineH = Math.max(12, typo.fontSize * typo.lineHeight);
      const cols = Math.min(240, Math.max(20, Math.floor((width - 20) / charW)));
      const rows = Math.min(100, Math.max(6, Math.floor((height - 16) / lineH)));
      return { cols, rows };
    }
    fitActiveSession() {
      const active = this.activeSessionId ? this.sessions.get(this.activeSessionId) : void 0;
      if (!active || active.dto.status !== "connected") return;
      const { cols, rows } = this.computeTargetDimensions();
      if (cols === active.dto.cols && rows === active.dto.rows) return;
      active.dto.cols = cols;
      active.dto.rows = rows;
      if (active.terminal) {
        try {
          active.terminal.resize(cols, rows);
        } catch {
        }
      }
      if (active.resizeTimer) clearTimeout(active.resizeTimer);
      active.resizeTimer = setTimeout(() => {
        active.resizeTimer = void 0;
        void this.bridge.op(
          {
            op: "terminal.resize",
            params: { sessionId: active.dto.sessionId, cols, rows }
          },
          { bindEpoch: true }
        );
      }, 120);
    }
    notifyCount() {
      this.onSessionCountChange?.(this.activeCount());
    }
    render() {
      const locale = this.getLocale();
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      clear(this.element);
      const readOnlyNotice = this.readOnlyMode ? h("div", { className: "k8s-notice-box" }, t(locale, "terminal.readOnlyNotice")) : null;
      const containerSelect = h(
        "select",
        {
          className: "k8s-select",
          disabled: this.containers.length === 0 || this.starting,
          attrs: { "aria-label": t(locale, "terminal.container") },
          onChange: (event) => {
            this.selectedContainer = event.target.value;
          }
        },
        ...this.containers.length > 0 ? this.containers.map(
          (c) => h(
            "option",
            { value: c.name, selected: c.name === this.selectedContainer },
            c.category === "app" ? c.name : `${c.name} [${c.category}]`
          )
        ) : [h("option", { value: "" }, this.targetNode?.resource?.name ?? t(locale, "terminal.container"))]
      );
      const shellSelect = h(
        "select",
        {
          className: "k8s-select",
          disabled: this.starting,
          attrs: { "aria-label": t(locale, "terminal.shell") },
          onChange: (event) => {
            this.selectedShellIdx = Number(event.target.value) || 0;
          }
        },
        ...SHELL_PRESETS.map(
          (preset, idx) => h("option", { value: String(idx), selected: idx === this.selectedShellIdx }, preset.label)
        )
      );
      const active = this.activeSessionId ? this.sessions.get(this.activeSessionId) : void 0;
      const toolbar = h(
        "div",
        { className: "k8s-terminal-toolbar" },
        containerSelect,
        shellSelect,
        h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs k8s-btn-primary",
            disabled: this.readOnlyMode || this.starting || !this.targetNode || !this.selectedContainer,
            onClick: () => void this.startNewSession()
          },
          createIcon("terminal", "", 12),
          this.sessions.size > 0 ? t(locale, "terminal.newSession") : t(locale, "terminal.connect")
        ),
        active ? h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            onClick: () => {
              active.terminal?.clear();
              active.fallbackText = "";
              if (active.fallbackEl) active.fallbackEl.textContent = "";
            }
          },
          t(locale, "terminal.clear")
        ) : null,
        active ? h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs k8s-btn-danger",
            onClick: () => void this.terminateSession(active.dto.sessionId)
          },
          createIcon("stop", "", 12),
          t(locale, "terminal.terminate")
        ) : null
      );
      if (readOnlyNotice) this.element.appendChild(readOnlyNotice);
      this.element.appendChild(toolbar);
      if (this.sessions.size === 0) {
        this.element.appendChild(
          createEmptyState({
            icon: "terminal",
            title: t(locale, "inspector.tabTerminal"),
            description: t(locale, "terminal.empty")
          })
        );
        return;
      }
      const tabBar = h(
        "div",
        { className: "k8s-terminal-tabs", role: "tablist" },
        ...[...this.sessions.values()].map((s15) => {
          const isActive = s15.dto.sessionId === this.activeSessionId;
          const dotCls = `k8s-terminal-dot is-${s15.dto.status}`;
          return h(
            "div",
            {
              className: isActive ? "k8s-terminal-tab is-active" : "k8s-terminal-tab",
              role: "tab",
              tabIndex: isActive ? 0 : -1,
              dataset: { terminalSessionId: s15.dto.sessionId },
              attrs: { "aria-selected": String(isActive) },
              onClick: () => {
                this.activeSessionId = s15.dto.sessionId;
                this.render();
                this.fitActiveSession();
                s15.terminal?.focus();
              }
            },
            createIcon("terminal", "", 12),
            h("span", { className: dotCls }),
            h("span", { className: "k8s-terminal-tab-label k8s-mono" }, `${s15.dto.podName}/${s15.dto.container}`),
            h(
              "button",
              {
                type: "button",
                className: "k8s-terminal-tab-close",
                title: t(locale, "terminal.terminate"),
                attrs: { "aria-label": t(locale, "terminal.terminate") },
                onClick: (ev) => {
                  ev.stopPropagation();
                  void this.terminateSession(s15.dto.sessionId);
                }
              },
              createIcon("close", "", 11)
            )
          );
        })
      );
      this.element.appendChild(tabBar);
      const stage = h("div", { className: "k8s-terminal-stage" });
      this.stageEl = stage;
      if (active) {
        stage.appendChild(active.mountEl);
      }
      this.element.appendChild(stage);
      if (active) {
        const statusText = active.dto.status === "connected" ? t(locale, "terminal.statusConnected") : active.dto.status === "connecting" ? t(locale, "terminal.statusConnecting") : active.dto.status === "error" ? t(locale, "terminal.statusError") : t(locale, "terminal.statusClosed");
        this.element.appendChild(
          h(
            "div",
            { className: "k8s-terminal-status-bar k8s-mono" },
            h("span", null, `${active.dto.namespace}/${active.dto.podName} (${active.dto.container}) \xB7 ${active.dto.command.join(" ")}`),
            h("span", null, `${statusText} \xB7 ${active.dto.cols}x${active.dto.rows}`)
          )
        );
      }
      if (typeof ResizeObserver === "function") {
        this.resizeObserver = new ResizeObserver(() => {
          this.fitActiveSession();
        });
        this.resizeObserver.observe(stage);
      }
    }
  };

  // src/panel/views/helm-dialogs.ts
  async function exportYamlFile(bridge, toasts, locale, suggestedName, content) {
    if (!bridge.canSaveAs()) {
      toasts.show({ message: t(locale, "helm.saveUnavailable"), tone: "warning" });
      return;
    }
    const ok = await bridge.saveAs({
      suggestedName,
      data: content,
      mimeType: "application/yaml"
    });
    if (ok) {
      toasts.show({ message: t(locale, "helm.savedAs", suggestedName), tone: "success" });
    }
  }
  function makeCopySaveButtons(bridge, toasts, locale, text, suggestedName) {
    return h(
      "div",
      { className: "k8s-helm-subtabs" },
      h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-xs",
          onClick: () => {
            const ok = copyTextSync(text);
            toasts.show({
              message: ok ? t(locale, "toast.copied", suggestedName) : t(locale, "toast.copyFailed"),
              tone: ok ? "success" : "warning"
            });
          }
        },
        createIcon("copy", "", 12),
        t(locale, "action.copyName")
      ),
      h(
        "button",
        {
          type: "button",
          className: "k8s-btn k8s-btn-xs",
          dataset: { action: "helm-save-as" },
          onClick: () => {
            void exportYamlFile(bridge, toasts, locale, suggestedName, text);
          }
        },
        createIcon("download", "", 12),
        t(locale, "helm.saveAs")
      )
    );
  }
  function renderHelmInspectorView(params) {
    const { locale, bridge, toasts, state } = params;
    const root = h("div", { className: "k8s-inspector-body k8s-helm-viewer" });
    if (state.loading) {
      root.appendChild(h("div", { className: "k8s-muted-text" }, t(locale, "info.loading")));
      return root;
    }
    if (state.error) {
      root.appendChild(
        createErrorState({
          title: t(locale, "helm.tabTitle"),
          description: state.error
        })
      );
      return root;
    }
    if (!state.payload) {
      root.appendChild(
        createEmptyState({
          icon: "helm",
          title: t(locale, "helm.tabTitle"),
          description: t(locale, "helm.empty")
        })
      );
      return root;
    }
    const payload = state.payload;
    if (payload.kind === "release-get") {
      const d = payload.data;
      const subTabs = h(
        "div",
        { className: "k8s-helm-subtabs" },
        ...["manifest", "notes", "values"].map((tabKey) => {
          const labelKey = tabKey === "manifest" ? "helm.getManifest" : tabKey === "notes" ? "helm.getNotes" : "helm.getValues";
          return h(
            "button",
            {
              type: "button",
              className: state.releaseSubTab === tabKey ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
              dataset: { helmSubtab: tabKey },
              onClick: () => params.onSelectReleaseSubTab(tabKey)
            },
            t(locale, labelKey)
          );
        })
      );
      root.appendChild(
        h(
          "div",
          { className: "k8s-helm-header" },
          h(
            "div",
            null,
            h("div", { className: "k8s-state-title" }, `${d.releaseName} (rev ${d.revision})`),
            h(
              "div",
              { className: "k8s-helm-meta-row" },
              h("span", { className: "k8s-badge" }, d.status),
              h("span", { className: "k8s-mono" }, d.namespace),
              d.chart ? h("span", { className: "k8s-mono" }, d.chart) : null,
              d.appVersion ? h("span", null, `app ${d.appVersion}`) : null
            )
          ),
          subTabs
        )
      );
      if (state.releaseSubTab === "manifest") {
        root.appendChild(
          makeCopySaveButtons(bridge, toasts, locale, d.manifest, `${d.releaseName}-r${d.revision}-manifest.yaml`)
        );
        root.appendChild(renderHighlightedCode({ code: d.manifest || t(locale, "helm.emptyManifest"), format: "yaml" }));
      } else if (state.releaseSubTab === "notes") {
        root.appendChild(h("pre", { className: "k8s-helm-pre" }, d.notes || t(locale, "helm.noNotes")));
      } else {
        const revealBtn = h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            dataset: { action: "helm-toggle-values" },
            onClick: () => params.onToggleValuesReveal()
          },
          createIcon(state.valuesRevealed ? "lock" : "unlock", "", 12),
          t(locale, state.valuesRevealed ? "helm.hideValues" : "helm.revealValues")
        );
        if (!state.valuesRevealed) {
          root.appendChild(
            h(
              "div",
              { className: "k8s-helm-values-mask", dataset: { helmValuesMasked: "true" } },
              h("span", null, t(locale, "helm.valuesMasked")),
              h("div", { className: "k8s-mono" }, "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022"),
              revealBtn
            )
          );
        } else {
          root.appendChild(
            h(
              "div",
              { className: "k8s-helm-subtabs" },
              revealBtn,
              makeCopySaveButtons(bridge, toasts, locale, d.valuesYaml, `${d.releaseName}-r${d.revision}-values.yaml`)
            )
          );
          root.appendChild(
            h(
              "div",
              { dataset: { helmValuesRevealed: "true" } },
              renderHighlightedCode({ code: d.valuesYaml, format: "yaml" })
            )
          );
        }
      }
      return root;
    }
    if (payload.kind === "template-preview") {
      const d = payload.data;
      const pills = h(
        "div",
        { className: "k8s-helm-doc-pills" },
        h(
          "button",
          {
            type: "button",
            className: state.selectedDocIndex === -1 ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
            onClick: () => params.onSelectPreviewDoc(-1)
          },
          t(locale, "helm.allDocuments")
        ),
        ...d.documents.map(
          (doc) => h(
            "button",
            {
              type: "button",
              className: state.selectedDocIndex === doc.index ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
              title: doc.source ?? `Document #${doc.index + 1}`,
              onClick: () => params.onSelectPreviewDoc(doc.index)
            },
            doc.kind && doc.name ? `${doc.kind}/${doc.name}` : doc.source || `Doc ${doc.index + 1}`
          )
        )
      );
      const activeDoc = state.selectedDocIndex >= 0 ? d.documents.find((item) => item.index === state.selectedDocIndex) : void 0;
      const activeYaml = activeDoc ? activeDoc.yaml : d.rawYaml;
      root.appendChild(
        h(
          "div",
          { className: "k8s-helm-header" },
          h(
            "div",
            null,
            h("div", { className: "k8s-state-title" }, `${t(locale, "action.helmTemplatePreview")}: ${d.releaseName}`),
            h(
              "div",
              { className: "k8s-helm-meta-row" },
              h("span", { className: "k8s-mono" }, d.chartRef),
              h("span", null, t(locale, "helm.docCount", d.documents.length))
            )
          ),
          makeCopySaveButtons(bridge, toasts, locale, activeYaml, `${d.releaseName}-preview.yaml`)
        )
      );
      root.appendChild(pills);
      if (activeDoc?.source) {
        root.appendChild(h("div", { className: "k8s-muted-text k8s-mono" }, `# Source: ${activeDoc.source}`));
      }
      root.appendChild(renderHighlightedCode({ code: activeYaml || t(locale, "helm.emptyOutput"), format: "yaml" }));
      return root;
    }
    if (payload.kind === "inspect-chart") {
      const d = payload.data;
      root.appendChild(
        h(
          "div",
          { className: "k8s-helm-header" },
          h("div", { className: "k8s-state-title" }, `${t(locale, "action.helmInspectChart")}: ${d.chartRef}`),
          makeCopySaveButtons(bridge, toasts, locale, d.chartYaml, "Chart.yaml")
        )
      );
      root.appendChild(renderHighlightedCode({ code: d.chartYaml, format: "yaml" }));
      return root;
    }
    if (payload.kind === "fetch-values") {
      const d = payload.data;
      const baseName = d.chartRef.replace(/[^A-Za-z0-9._-]/g, "-");
      root.appendChild(
        h(
          "div",
          { className: "k8s-helm-header" },
          h("div", { className: "k8s-state-title" }, `${t(locale, "action.helmFetchValues")}: ${d.chartRef}`),
          makeCopySaveButtons(bridge, toasts, locale, d.valuesYaml, `${baseName}-values.yaml`)
        )
      );
      root.appendChild(renderHighlightedCode({ code: d.valuesYaml, format: "yaml" }));
      return root;
    }
    if (payload.kind === "template") {
      root.appendChild(
        h(
          "div",
          { className: "k8s-helm-header" },
          h("div", { className: "k8s-state-title" }, payload.title),
          makeCopySaveButtons(bridge, toasts, locale, payload.data.yaml, "rendered-template.yaml")
        )
      );
      root.appendChild(renderHighlightedCode({ code: payload.data.yaml, format: "yaml" }));
      return root;
    }
    if (payload.kind === "dry-run") {
      const d = payload.data;
      root.appendChild(
        h(
          "div",
          { className: "k8s-helm-header" },
          h(
            "div",
            { className: "k8s-state-title" },
            `${t(locale, "action.helmDryRun")}: ${d.namespace}/${d.releaseName}`
          ),
          makeCopySaveButtons(bridge, toasts, locale, d.output, `${d.releaseName}-dryrun.yaml`)
        )
      );
      root.appendChild(h("pre", { className: "k8s-helm-pre" }, d.output));
      return root;
    }
    if (payload.kind === "lint") {
      const d = payload.data;
      root.appendChild(
        h(
          "div",
          { className: "k8s-helm-header" },
          h("div", { className: "k8s-state-title" }, `${t(locale, "action.helmLint")}: ${d.chartDir}`),
          h(
            "span",
            { className: d.passed ? "k8s-badge k8s-badge-ready" : "k8s-badge k8s-badge-error" },
            d.passed ? t(locale, "helm.lintPassed") : t(locale, "helm.lintFailed", d.exitCode)
          )
        )
      );
      if (d.messages.length > 0) {
        root.appendChild(
          h(
            "div",
            { className: "k8s-helm-lint-list" },
            ...d.messages.map(
              (m2) => h(
                "div",
                {
                  className: m2.severity === "ERROR" ? "k8s-helm-lint-item is-error" : m2.severity === "WARNING" ? "k8s-helm-lint-item is-warning" : "k8s-helm-lint-item"
                },
                h("span", { className: "k8s-badge" }, m2.severity),
                m2.path ? h("span", { className: "k8s-mono" }, m2.path) : null,
                h("span", null, m2.message)
              )
            )
          )
        );
      }
      root.appendChild(h("pre", { className: "k8s-helm-pre" }, d.output));
      return root;
    }
    if (payload.kind === "dependencies") {
      const d = payload.data;
      root.appendChild(
        h(
          "div",
          { className: "k8s-helm-header" },
          h("div", { className: "k8s-state-title" }, `${t(locale, "action.helmDependencies")}: ${d.chartDir}`)
        )
      );
      if (d.dependencies.length > 0) {
        const table = new Table({
          ariaLabel: t(locale, "action.helmDependencies"),
          emptyLabel: t(locale, "tree.noItems"),
          getRowId: (row) => `${row.name}:${row.version}`,
          columns: [
            { key: "name", label: "Name", mono: true, getValue: (r) => r.name },
            { key: "version", label: "Version", mono: true, getValue: (r) => r.version },
            { key: "repository", label: "Repository", mono: true, getValue: (r) => r.repository },
            { key: "status", label: "Status", getValue: (r) => r.status }
          ]
        });
        table.setRows(d.dependencies);
        root.appendChild(table.element);
      } else {
        root.appendChild(h("pre", { className: "k8s-helm-pre" }, d.raw || t(locale, "helm.noDependencies")));
      }
      return root;
    }
    if (payload.kind === "version") {
      const d = payload.data;
      root.appendChild(
        h(
          "div",
          { className: "k8s-helm-header" },
          h("div", { className: "k8s-state-title" }, t(locale, "action.helmVersion")),
          h("span", { className: "k8s-badge k8s-mono" }, d.version)
        )
      );
      root.appendChild(h("pre", { className: "k8s-helm-pre" }, `Binary: ${d.binary}
${d.raw}`));
      return root;
    }
    if (payload.kind === "convert") {
      const d = payload.data;
      root.appendChild(
        h(
          "div",
          { className: "k8s-helm-header" },
          h("div", { className: "k8s-state-title" }, t(locale, "action.helmConvertToTemplate")),
          makeCopySaveButtons(bridge, toasts, locale, d.templateYaml, "template.yaml")
        )
      );
      root.appendChild(h("div", { className: "k8s-muted-text" }, d.message));
      root.appendChild(renderHighlightedCode({ code: d.templateYaml, format: "yaml" }));
      return root;
    }
    if (payload.kind === "parameterise") {
      const d = payload.data;
      root.appendChild(
        h(
          "div",
          { className: "k8s-helm-header" },
          h("div", { className: "k8s-state-title" }, t(locale, "action.helmParameterise")),
          makeCopySaveButtons(bridge, toasts, locale, d.valuesYaml, "values.yaml")
        )
      );
      root.appendChild(h("div", { className: "k8s-muted-text" }, d.message));
      root.appendChild(h("div", { className: "k8s-field-label" }, t(locale, "helm.templateYaml")));
      root.appendChild(renderHighlightedCode({ code: d.templateYaml, format: "yaml" }));
      root.appendChild(h("div", { className: "k8s-field-label" }, "values.yaml"));
      root.appendChild(renderHighlightedCode({ code: d.valuesYaml, format: "yaml" }));
      return root;
    }
    const mk = payload.data;
    root.appendChild(
      h(
        "div",
        { className: "k8s-helm-header" },
        h("div", { className: "k8s-state-title" }, t(locale, "minikube.statusTitle", mk.profile)),
        h(
          "span",
          { className: mk.running ? "k8s-badge k8s-badge-ready" : "k8s-badge k8s-badge-warning" },
          mk.running ? t(locale, "minikube.running") : t(locale, "minikube.stopped")
        )
      )
    );
    root.appendChild(
      h(
        "dl",
        { className: "k8s-minikube-grid" },
        h("dt", { className: "k8s-info-key" }, "Context"),
        h("dd", { className: "k8s-mono" }, mk.context),
        h("dt", { className: "k8s-info-key" }, "Profile"),
        h("dd", { className: "k8s-mono" }, mk.profile),
        mk.host ? h("dt", { className: "k8s-info-key" }, "Host") : null,
        mk.host ? h("dd", { className: "k8s-mono" }, mk.host) : null,
        mk.kubelet ? h("dt", { className: "k8s-info-key" }, "Kubelet") : null,
        mk.kubelet ? h("dd", { className: "k8s-mono" }, mk.kubelet) : null,
        mk.apiserver ? h("dt", { className: "k8s-info-key" }, "APIServer") : null,
        mk.apiserver ? h("dd", { className: "k8s-mono" }, mk.apiserver) : null,
        mk.kubeconfig ? h("dt", { className: "k8s-info-key" }, "Kubeconfig") : null,
        mk.kubeconfig ? h("dd", { className: "k8s-mono" }, mk.kubeconfig) : null
      )
    );
    if (mk.raw) {
      root.appendChild(h("pre", { className: "k8s-helm-pre" }, mk.raw));
    }
    return root;
  }
  function makeField(label, control) {
    return h("label", { className: "k8s-field" }, h("span", { className: "k8s-field-label" }, label), control);
  }
  function openHelmInstallDialog(options) {
    const { bridge, toasts, locale, readOnlyMode, context, namespace } = options;
    const errEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
    const releaseInput = h("input", {
      type: "text",
      className: "k8s-input k8s-mono",
      placeholder: "my-release",
      dataset: { role: "helm-release-name" }
    });
    const nsInput = h("input", {
      type: "text",
      className: "k8s-input k8s-mono",
      value: namespace || "default",
      dataset: { role: "helm-namespace" }
    });
    const chartInput = h("input", {
      type: "text",
      className: "k8s-input k8s-mono",
      value: options.initialChartRef ?? "",
      placeholder: "bitnami/nginx",
      dataset: { role: "helm-chart-ref" }
    });
    const versionInput = h("input", {
      type: "text",
      className: "k8s-input k8s-mono",
      value: options.initialVersion ?? "",
      placeholder: "1.0.0",
      dataset: { role: "helm-version" }
    });
    const createNsCheck = h("input", { type: "checkbox" });
    const valuesArea = h("textarea", {
      className: "k8s-editor-textarea k8s-code-pane",
      rows: 6,
      dir: "ltr",
      placeholder: "replicaCount: 2\n",
      dataset: { role: "helm-values-yaml" }
    });
    const submitBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-primary",
        disabled: readOnlyMode,
        onClick: () => void runInstall()
      },
      t(locale, "action.helmInstall")
    );
    const cancelBtn = h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.cancel"));
    const body = h(
      "div",
      { className: "k8s-helm-form" },
      readOnlyMode ? h("div", { className: "k8s-notice-box" }, t(locale, "helm.readOnlyBlocked")) : null,
      makeField(t(locale, "helm.releaseName"), releaseInput),
      makeField(t(locale, "helm.namespace"), nsInput),
      makeField(t(locale, "helm.chartRef"), chartInput),
      makeField(t(locale, "helm.versionOptional"), versionInput),
      h("label", { className: "k8s-checkbox-label" }, createNsCheck, h("span", null, t(locale, "helm.createNamespace"))),
      makeField(t(locale, "helm.valuesYaml"), valuesArea),
      errEl
    );
    const modal = new Modal({
      title: t(locale, "helm.installTitle"),
      body,
      footer: [cancelBtn, submitBtn],
      width: "md"
    });
    async function runInstall() {
      if (readOnlyMode) return;
      errEl.hidden = true;
      submitBtn.disabled = true;
      const res = await bridge.op({
        op: "helm.release.install",
        context,
        namespace: nsInput.value.trim() || "default",
        params: {
          context,
          namespace: nsInput.value.trim() || "default",
          releaseName: releaseInput.value.trim(),
          chartRef: chartInput.value.trim(),
          version: versionInput.value.trim() || void 0,
          valuesYaml: valuesArea.value || void 0,
          createNamespace: createNsCheck.checked,
          confirmed: true
        }
      });
      submitBtn.disabled = false;
      if (res.stale) return;
      if (!res.response.ok) {
        errEl.textContent = res.response.error.message;
        errEl.hidden = false;
        return;
      }
      toasts.show({ message: res.response.data.message, tone: "success" });
      modal.close();
      options.onSuccess?.();
    }
    modal.open();
    return modal;
  }
  function openHelmRollbackDialog(options) {
    const { bridge, toasts, locale, readOnlyMode, context, namespace, releaseName } = options;
    const errEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
    const revInput = h("input", {
      type: "number",
      className: "k8s-input k8s-mono",
      value: String(options.initialRevision ?? 1),
      attrs: { min: "1", step: "1" }
    });
    const submitBtn = h(
      "button",
      {
        type: "button",
        className: "k8s-btn k8s-btn-primary",
        disabled: readOnlyMode,
        onClick: () => void runRollback()
      },
      t(locale, "action.helmRollback")
    );
    const cancelBtn = h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.cancel"));
    const modal = new Modal({
      title: t(locale, "helm.rollbackTitle", releaseName),
      body: h(
        "div",
        { className: "k8s-helm-form" },
        readOnlyMode ? h("div", { className: "k8s-notice-box" }, t(locale, "helm.readOnlyBlocked")) : null,
        makeField(t(locale, "helm.revision"), revInput),
        errEl
      ),
      footer: [cancelBtn, submitBtn],
      width: "sm"
    });
    async function runRollback() {
      if (readOnlyMode) return;
      const revision = Number(revInput.value);
      if (!Number.isInteger(revision) || revision < 1) {
        errEl.textContent = t(locale, "helm.invalidRevision");
        errEl.hidden = false;
        return;
      }
      errEl.hidden = true;
      submitBtn.disabled = true;
      const res = await bridge.op({
        op: "helm.release.rollback",
        context,
        namespace,
        params: { context, namespace, releaseName, revision, confirmed: true }
      });
      submitBtn.disabled = false;
      if (res.stale) return;
      if (!res.response.ok) {
        errEl.textContent = res.response.error.message;
        errEl.hidden = false;
        return;
      }
      toasts.show({ message: res.response.data.message, tone: "success" });
      modal.close();
      options.onSuccess?.();
    }
    modal.open();
    return modal;
  }
  async function openHelmUninstallDialog(options) {
    const { bridge, toasts, locale, readOnlyMode, context, namespace, releaseName } = options;
    if (readOnlyMode) {
      toasts.show({ message: t(locale, "helm.readOnlyBlocked"), tone: "warning" });
      return false;
    }
    const { promise } = openConfirmDialog({
      title: t(locale, "helm.uninstallTitle", releaseName),
      message: t(locale, "helm.uninstallMsg", releaseName, namespace),
      confirmLabel: t(locale, "action.helmUninstall"),
      cancelLabel: t(locale, "dialog.cancel"),
      danger: true,
      requireExactMatch: releaseName,
      matchPrompt: t(locale, "dialog.typeToConfirm", releaseName)
    });
    const confirmed = await promise;
    if (!confirmed) return false;
    const res = await bridge.op({
      op: "helm.release.uninstall",
      context,
      namespace,
      params: {
        context,
        namespace,
        releaseName,
        confirmName: releaseName
      }
    });
    if (res.stale) return false;
    if (!res.response.ok) {
      toasts.show({ message: res.response.error.message, tone: "error" });
      return false;
    }
    toasts.show({ message: res.response.data.message, tone: "success" });
    options.onSuccess?.();
    return true;
  }
  function openHelmRenderDialog(options) {
    const { mode, bridge, toasts, locale, context, namespace } = options;
    const errEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
    const releaseInput = h("input", { type: "text", className: "k8s-input k8s-mono", value: "preview-release" });
    const nsInput = h("input", { type: "text", className: "k8s-input k8s-mono", value: namespace || "default" });
    const chartInput = h("input", {
      type: "text",
      className: "k8s-input k8s-mono",
      value: options.initialChartRef ?? "",
      placeholder: "bitnami/nginx"
    });
    const versionInput = h("input", {
      type: "text",
      className: "k8s-input k8s-mono",
      value: options.initialVersion ?? ""
    });
    const valuesArea = h("textarea", {
      className: "k8s-editor-textarea k8s-code-pane",
      rows: 5,
      dir: "ltr",
      placeholder: "replicaCount: 1\n"
    });
    const titleKey = mode === "template" ? "action.helmTemplate" : mode === "templatePreview" ? "action.helmTemplatePreview" : "action.helmDryRun";
    const submitBtn = h("button", { type: "button", className: "k8s-btn k8s-btn-primary", onClick: () => void submit() }, t(locale, "helm.run"));
    const cancelBtn = h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.cancel"));
    const modal = new Modal({
      title: t(locale, titleKey),
      body: h(
        "div",
        { className: "k8s-helm-form" },
        makeField(t(locale, "helm.releaseName"), releaseInput),
        makeField(t(locale, "helm.namespace"), nsInput),
        makeField(t(locale, "helm.chartRef"), chartInput),
        makeField(t(locale, "helm.versionOptional"), versionInput),
        makeField(t(locale, "helm.valuesYaml"), valuesArea),
        errEl
      ),
      footer: [cancelBtn, submitBtn],
      width: "md"
    });
    async function submit() {
      errEl.hidden = true;
      submitBtn.disabled = true;
      const op = mode === "template" ? "helm.template" : mode === "templatePreview" ? "helm.templatePreview" : "helm.dryRun";
      const res = await bridge.op({
        op,
        context: mode === "dryRun" ? context : void 0,
        namespace: nsInput.value.trim() || "default",
        params: {
          context: mode === "dryRun" ? context : void 0,
          namespace: nsInput.value.trim() || "default",
          releaseName: releaseInput.value.trim(),
          chartRef: chartInput.value.trim(),
          version: versionInput.value.trim() || void 0,
          valuesYaml: valuesArea.value || void 0
        }
      });
      submitBtn.disabled = false;
      if (res.stale) return;
      if (!res.response.ok) {
        errEl.textContent = res.response.error.message;
        errEl.hidden = false;
        return;
      }
      if (mode === "template") {
        options.onResult({
          kind: "template",
          title: `${t(locale, "action.helmTemplate")}: ${releaseInput.value.trim()}`,
          data: res.response.data
        });
      } else if (mode === "templatePreview") {
        options.onResult({ kind: "template-preview", data: res.response.data });
      } else {
        options.onResult({ kind: "dry-run", data: res.response.data });
      }
      toasts.show({ message: t(locale, titleKey), tone: "success", durationMs: 2e3 });
      modal.close();
    }
    modal.open();
    return modal;
  }
  function openHelmChartToolsDialog(options) {
    const { bridge, toasts, locale, readOnlyMode } = options;
    let activeTool = options.initialTool ?? "version";
    const navHost = h("div", { className: "k8s-helm-tools-nav" });
    const formHost = h("div", { className: "k8s-helm-form" });
    const errEl = h("div", { className: "k8s-form-error", hidden: true, attrs: { role: "alert" } });
    const toolItems = [
      { id: "version", labelKey: "action.helmVersion" },
      { id: "install", labelKey: "action.helmInstall", isWrite: true },
      { id: "lint", labelKey: "action.helmLint" },
      { id: "dependencies", labelKey: "action.helmDependencies" },
      { id: "fetch", labelKey: "action.helmFetch", isWrite: true },
      { id: "depUp", labelKey: "action.helmDepUp", isWrite: true },
      { id: "create", labelKey: "action.helmCreate", isWrite: true },
      { id: "package", labelKey: "action.helmPackage", isWrite: true },
      { id: "insertDependency", labelKey: "action.helmInsertReq", isWrite: true },
      { id: "convertToTemplate", labelKey: "action.helmConvertToTemplate" },
      { id: "parameterise", labelKey: "action.helmParameterise" }
    ];
    let runHandler = async () => {
    };
    const runBtn = h("button", { type: "button", className: "k8s-btn k8s-btn-primary", onClick: () => void runHandler() }, t(locale, "helm.run"));
    const closeBtn = h("button", { type: "button", className: "k8s-btn", onClick: () => modal.close() }, t(locale, "dialog.close"));
    const renderToolForm = () => {
      clear(navHost);
      clear(formHost);
      errEl.hidden = true;
      for (const item of toolItems) {
        navHost.appendChild(
          h(
            "button",
            {
              type: "button",
              className: activeTool === item.id ? "k8s-btn k8s-btn-xs is-active" : "k8s-btn k8s-btn-xs",
              dataset: { helmTool: item.id },
              onClick: () => {
                activeTool = item.id;
                renderToolForm();
              }
            },
            t(locale, item.labelKey)
          )
        );
      }
      const activeSpec = toolItems.find((item) => item.id === activeTool);
      const blockedWrite = Boolean(activeSpec?.isWrite && readOnlyMode);
      runBtn.disabled = blockedWrite;
      if (blockedWrite) {
        formHost.appendChild(h("div", { className: "k8s-notice-box" }, t(locale, "helm.readOnlyBlocked")));
      }
      if (activeTool === "version") {
        formHost.appendChild(h("p", { className: "k8s-modal-message" }, t(locale, "helm.versionDesc")));
        runHandler = async () => {
          const res = await bridge.op({ op: "helm.version" });
          if (res.stale) return;
          if (!res.response.ok) {
            errEl.textContent = res.response.error.message;
            errEl.hidden = false;
            return;
          }
          options.onResult({ kind: "version", data: res.response.data });
          modal.close();
        };
      } else if (activeTool === "install") {
        const releaseInput = h("input", { type: "text", className: "k8s-input k8s-mono", placeholder: "my-release" });
        const nsInput = h("input", { type: "text", className: "k8s-input k8s-mono", value: options.namespace || "default" });
        const chartInput = h("input", {
          type: "text",
          className: "k8s-input k8s-mono",
          value: options.prefill?.chartRef ?? "",
          placeholder: "./my-chart or oci://registry/chart"
        });
        const verInput = h("input", { type: "text", className: "k8s-input k8s-mono", value: options.prefill?.version ?? "" });
        const createNsCheck = h("input", { type: "checkbox" });
        const valsArea = h("textarea", { className: "k8s-editor-textarea k8s-code-pane", rows: 4, dir: "ltr" });
        formHost.append(
          makeField(t(locale, "helm.releaseName"), releaseInput),
          makeField(t(locale, "helm.namespace"), nsInput),
          makeField(t(locale, "helm.chartRef"), chartInput),
          makeField(t(locale, "helm.versionOptional"), verInput),
          h("label", { className: "k8s-checkbox-label" }, createNsCheck, h("span", null, t(locale, "helm.createNamespace"))),
          makeField(t(locale, "helm.valuesYaml"), valsArea)
        );
        runHandler = async () => {
          const ctx = options.context ?? "";
          const ns2 = nsInput.value.trim() || "default";
          const res = await bridge.op({
            op: "helm.release.install",
            context: ctx,
            namespace: ns2,
            params: {
              context: ctx,
              namespace: ns2,
              releaseName: releaseInput.value.trim(),
              chartRef: chartInput.value.trim(),
              version: verInput.value.trim() || void 0,
              valuesYaml: valsArea.value || void 0,
              createNamespace: createNsCheck.checked,
              confirmed: true
            }
          });
          if (res.stale) return;
          if (!res.response.ok) {
            errEl.textContent = res.response.error.message;
            errEl.hidden = false;
            return;
          }
          toasts.show({ message: res.response.data.message, tone: "success" });
          modal.close();
          options.onReleaseMutated?.();
        };
      } else if (activeTool === "lint") {
        const dirInput = h("input", { type: "text", className: "k8s-input k8s-mono", placeholder: "/path/to/chart" });
        const valsArea = h("textarea", { className: "k8s-editor-textarea k8s-code-pane", rows: 4, dir: "ltr" });
        formHost.append(makeField(t(locale, "helm.chartDir"), dirInput), makeField(t(locale, "helm.valuesYaml"), valsArea));
        runHandler = async () => {
          const res = await bridge.op({ op: "helm.lint", params: { chartDir: dirInput.value.trim(), valuesYaml: valsArea.value || void 0 } });
          if (res.stale) return;
          if (!res.response.ok) {
            errEl.textContent = res.response.error.message;
            errEl.hidden = false;
            return;
          }
          options.onResult({ kind: "lint", data: res.response.data });
          modal.close();
        };
      } else if (activeTool === "dependencies") {
        const dirInput = h("input", { type: "text", className: "k8s-input k8s-mono", placeholder: "/path/to/chart" });
        formHost.append(makeField(t(locale, "helm.chartDir"), dirInput));
        runHandler = async () => {
          const res = await bridge.op({ op: "helm.dependencies", params: { chartDir: dirInput.value.trim() } });
          if (res.stale) return;
          if (!res.response.ok) {
            errEl.textContent = res.response.error.message;
            errEl.hidden = false;
            return;
          }
          options.onResult({ kind: "dependencies", data: res.response.data });
          modal.close();
        };
      } else if (activeTool === "fetch") {
        const chartInput = h("input", { type: "text", className: "k8s-input k8s-mono", value: options.prefill?.chartRef ?? "" });
        const verInput = h("input", { type: "text", className: "k8s-input k8s-mono", value: options.prefill?.version ?? "" });
        const destInput = h("input", { type: "text", className: "k8s-input k8s-mono", placeholder: "/path/to/destination" });
        const untarCheck = h("input", { type: "checkbox" });
        formHost.append(
          makeField(t(locale, "helm.chartRef"), chartInput),
          makeField(t(locale, "helm.versionOptional"), verInput),
          makeField(t(locale, "helm.destinationDir"), destInput),
          h("label", { className: "k8s-checkbox-label" }, untarCheck, h("span", null, t(locale, "helm.untar")))
        );
        runHandler = async () => {
          const res = await bridge.op({
            op: "helm.fetch",
            params: { chartRef: chartInput.value.trim(), version: verInput.value.trim() || void 0, destinationDir: destInput.value.trim(), untar: untarCheck.checked, confirmed: true }
          });
          if (res.stale) return;
          if (!res.response.ok) {
            errEl.textContent = res.response.error.message;
            errEl.hidden = false;
            return;
          }
          toasts.show({ message: res.response.data.message, tone: "success" });
          modal.close();
        };
      } else if (activeTool === "depUp") {
        const dirInput = h("input", { type: "text", className: "k8s-input k8s-mono", placeholder: "/path/to/chart" });
        formHost.append(makeField(t(locale, "helm.chartDir"), dirInput));
        runHandler = async () => {
          const res = await bridge.op({ op: "helm.depUp", params: { chartDir: dirInput.value.trim(), confirmed: true } });
          if (res.stale) return;
          if (!res.response.ok) {
            errEl.textContent = res.response.error.message;
            errEl.hidden = false;
            return;
          }
          toasts.show({ message: res.response.data.message, tone: "success" });
          modal.close();
        };
      } else if (activeTool === "create") {
        const parentInput = h("input", { type: "text", className: "k8s-input k8s-mono", placeholder: "/path/to/workspace" });
        const nameInput = h("input", { type: "text", className: "k8s-input k8s-mono", placeholder: "my-chart" });
        formHost.append(makeField(t(locale, "helm.parentDir"), parentInput), makeField(t(locale, "helm.chartName"), nameInput));
        runHandler = async () => {
          const res = await bridge.op({ op: "helm.create", params: { parentDir: parentInput.value.trim(), chartName: nameInput.value.trim(), confirmed: true } });
          if (res.stale) return;
          if (!res.response.ok) {
            errEl.textContent = res.response.error.message;
            errEl.hidden = false;
            return;
          }
          toasts.show({ message: res.response.data.message, tone: "success" });
          modal.close();
        };
      } else if (activeTool === "package") {
        const dirInput = h("input", { type: "text", className: "k8s-input k8s-mono", placeholder: "/path/to/chart" });
        const destInput = h("input", { type: "text", className: "k8s-input k8s-mono", placeholder: "/path/to/output" });
        formHost.append(makeField(t(locale, "helm.chartDir"), dirInput), makeField(t(locale, "helm.destinationOptional"), destInput));
        runHandler = async () => {
          const res = await bridge.op({
            op: "helm.package",
            params: { chartDir: dirInput.value.trim(), destinationDir: destInput.value.trim() || void 0, confirmed: true }
          });
          if (res.stale) return;
          if (!res.response.ok) {
            errEl.textContent = res.response.error.message;
            errEl.hidden = false;
            return;
          }
          toasts.show({ message: res.response.data.message, tone: "success" });
          modal.close();
        };
      } else if (activeTool === "insertDependency") {
        const dirInput = h("input", { type: "text", className: "k8s-input k8s-mono", placeholder: "/path/to/chart" });
        const nameInput = h("input", { type: "text", className: "k8s-input k8s-mono", value: options.prefill?.chartName ?? "" });
        const verInput = h("input", { type: "text", className: "k8s-input k8s-mono", value: options.prefill?.version ?? "" });
        const repoInput = h("input", { type: "text", className: "k8s-input k8s-mono", value: options.prefill?.repositoryUrl ?? "" });
        formHost.append(
          makeField(t(locale, "helm.chartDir"), dirInput),
          makeField(t(locale, "helm.depName"), nameInput),
          makeField(t(locale, "helm.depVersion"), verInput),
          makeField(t(locale, "helm.depRepo"), repoInput)
        );
        runHandler = async () => {
          const res = await bridge.op({
            op: "helm.insertDependency",
            params: { chartDir: dirInput.value.trim(), name: nameInput.value.trim(), version: verInput.value.trim(), repository: repoInput.value.trim(), confirmed: true }
          });
          if (res.stale) return;
          if (!res.response.ok) {
            errEl.textContent = res.response.error.message;
            errEl.hidden = false;
            return;
          }
          toasts.show({ message: res.response.data.message, tone: "success" });
          modal.close();
        };
      } else if (activeTool === "convertToTemplate") {
        const yamlArea = h("textarea", { className: "k8s-editor-textarea k8s-code-pane", rows: 6, dir: "ltr" });
        const fileInput = h("input", { type: "text", className: "k8s-input k8s-mono" });
        const writeCheck = h("input", { type: "checkbox", disabled: readOnlyMode });
        const dirInput = h("input", { type: "text", className: "k8s-input k8s-mono" });
        const tmplInput = h("input", { type: "text", className: "k8s-input k8s-mono", value: "deployment.yaml" });
        formHost.append(
          makeField(t(locale, "helm.sourceYaml"), yamlArea),
          makeField(t(locale, "helm.filePathOptional"), fileInput),
          h("label", { className: "k8s-checkbox-label" }, writeCheck, h("span", null, t(locale, "helm.writeToDisk"))),
          makeField(t(locale, "helm.chartDir"), dirInput),
          makeField(t(locale, "helm.templateName"), tmplInput)
        );
        runHandler = async () => {
          const res = await bridge.op({
            op: "helm.convertToTemplate",
            params: {
              yaml: yamlArea.value || void 0,
              filePath: fileInput.value.trim() || void 0,
              writeFile: writeCheck.checked,
              chartDir: dirInput.value.trim() || void 0,
              templateName: tmplInput.value.trim() || void 0,
              confirmed: writeCheck.checked ? true : void 0
            }
          });
          if (res.stale) return;
          if (!res.response.ok) {
            errEl.textContent = res.response.error.message;
            errEl.hidden = false;
            return;
          }
          options.onResult({ kind: "convert", data: res.response.data });
          modal.close();
        };
      } else {
        const tmplArea = h("textarea", { className: "k8s-editor-textarea k8s-code-pane", rows: 5, dir: "ltr" });
        const valsArea = h("textarea", { className: "k8s-editor-textarea k8s-code-pane", rows: 3, dir: "ltr" });
        const propInput = h("input", { type: "text", className: "k8s-input k8s-mono", placeholder: "spec.replicas" });
        const paramInput = h("input", { type: "text", className: "k8s-input k8s-mono", placeholder: "replicaCount" });
        const writeCheck = h("input", { type: "checkbox", disabled: readOnlyMode });
        const dirInput = h("input", { type: "text", className: "k8s-input k8s-mono" });
        const relInput = h("input", { type: "text", className: "k8s-input k8s-mono", value: "templates/deployment.yaml" });
        formHost.append(
          makeField(t(locale, "helm.templateYaml"), tmplArea),
          makeField(t(locale, "helm.valuesYaml"), valsArea),
          makeField(t(locale, "helm.propertyPath"), propInput),
          makeField(t(locale, "helm.parameterName"), paramInput),
          h("label", { className: "k8s-checkbox-label" }, writeCheck, h("span", null, t(locale, "helm.writeToDisk"))),
          makeField(t(locale, "helm.chartDir"), dirInput),
          makeField(t(locale, "helm.templateRelPath"), relInput)
        );
        runHandler = async () => {
          const res = await bridge.op({
            op: "helm.parameterise",
            params: {
              templateYaml: tmplArea.value,
              valuesYaml: valsArea.value || void 0,
              propertyPath: propInput.value.trim(),
              parameterName: paramInput.value.trim(),
              writeFile: writeCheck.checked,
              chartDir: dirInput.value.trim() || void 0,
              templateRelPath: relInput.value.trim() || void 0,
              confirmed: writeCheck.checked ? true : void 0
            }
          });
          if (res.stale) return;
          if (!res.response.ok) {
            errEl.textContent = res.response.error.message;
            errEl.hidden = false;
            return;
          }
          options.onResult({ kind: "parameterise", data: res.response.data });
          modal.close();
        };
      }
    };
    const modal = new Modal({
      title: t(locale, "helm.chartTools"),
      body: [navHost, formHost, errEl],
      footer: [closeBtn, runBtn],
      width: "lg"
    });
    renderToolForm();
    modal.open();
    return modal;
  }
  async function openMinikubeActionDialog(options) {
    const { action, bridge, toasts, locale, readOnlyMode, context } = options;
    if (readOnlyMode) {
      toasts.show({ message: t(locale, "helm.readOnlyBlocked"), tone: "warning" });
      return false;
    }
    const { promise } = openConfirmDialog({
      title: t(locale, action === "start" ? "minikube.startTitle" : "minikube.stopTitle", context),
      message: t(locale, action === "start" ? "minikube.startMsg" : "minikube.stopMsg", context),
      confirmLabel: t(locale, action === "start" ? "action.minikubeStart" : "action.minikubeStop"),
      cancelLabel: t(locale, "dialog.cancel"),
      danger: action === "stop"
    });
    const confirmed = await promise;
    if (!confirmed) return false;
    const res = await bridge.op({
      op: action === "start" ? "minikube.start" : "minikube.stop",
      context,
      params: { context, confirmed: true }
    });
    if (res.stale) return false;
    if (!res.response.ok) {
      toasts.show({ message: res.response.error.message, tone: "error" });
      return false;
    }
    toasts.show({ message: res.response.data.message, tone: "success" });
    options.onSuccess?.();
    return true;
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
    onOpenExec;
    onOpenPortForward;
    onOpenDashboard;
    logsView;
    terminalView;
    portForwardsView;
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
    terminalCount = 0;
    portForwardCount = 0;
    // Phase 5 Helm / Minikube viewer state
    helmState = {
      loading: false,
      error: null,
      payload: null,
      releaseSubTab: "manifest",
      valuesRevealed: false,
      selectedDocIndex: -1
    };
    constructor(options) {
      this.bridge = options.bridge;
      this.toasts = options.toasts;
      this.getLocale = options.getLocale;
      this.onRefreshBranch = options.onRefreshBranch;
      this.onCopyNodeName = options.onCopyNodeName;
      this.onMutationApplied = options.onMutationApplied;
      this.onOpenExec = options.onOpenExec;
      this.onOpenPortForward = options.onOpenPortForward;
      this.onOpenDashboard = options.onOpenDashboard;
      this.element = h("div", { className: "k8s-inspector-host" });
      this.logsView = new LogsView({
        bridge: this.bridge,
        toasts: this.toasts,
        getLocale: this.getLocale
      });
      this.terminalView = new TerminalView({
        bridge: this.bridge,
        toasts: this.toasts,
        getLocale: this.getLocale,
        onSessionCountChange: (count) => {
          this.terminalCount = count;
          if (this.currentNode || this.activeTab === "terminal" || count > 0) {
            this.renderWorkspace();
          }
        }
      });
      this.portForwardsView = new PortForwardSessionsView({
        bridge: this.bridge,
        orca: options.orca,
        toasts: this.toasts,
        getLocale: this.getLocale,
        onCountChange: (count) => {
          this.portForwardCount = count;
          if (this.currentNode || this.activeTab === "port-forwards" || count > 0) {
            this.renderWorkspace();
          }
        }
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
          } else if (payload.kind === "terminal") {
            this.terminalView.handleStreamEvent(payload);
          } else if (payload.kind === "portforward") {
            this.portForwardsView.handleStreamEvent(payload);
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
          this.terminalView.reset();
          this.portForwardsView.reset();
          this.eventsView.reset();
          this.watchesView.reset();
          const kind = this.helmState.payload?.kind;
          const isClusterBound = kind === "release-get" || kind === "dry-run" || kind === "minikube-status";
          this.helmState = {
            ...this.helmState,
            valuesRevealed: false,
            ...isClusterBound ? { payload: null, loading: false, error: null } : {}
          };
          if (this.activeTab === "helm") {
            this.renderWorkspace();
          }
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
      this.terminalView.setReadOnlyMode(readOnly);
      if (this.currentNode || this.activeTab === "yaml" || this.activeTab === "terminal") {
        this.renderWorkspace();
      }
    }
    syncTheme() {
      this.terminalView.syncTheme();
    }
    syncTypography() {
      this.terminalView.syncTypography();
    }
    showHelmLoading(loading, error = null) {
      this.activeTab = "helm";
      this.helmState = {
        ...this.helmState,
        loading,
        error
      };
      this.renderWorkspace();
    }
    showHelmPayload(payload) {
      this.activeTab = "helm";
      this.helmState = {
        loading: false,
        error: null,
        payload,
        releaseSubTab: "manifest",
        valuesRevealed: false,
        selectedDocIndex: -1
      };
      this.renderWorkspace();
    }
    async openHelmReleaseGet(node) {
      const releaseName = node.resource?.release ?? node.resource?.name ?? "";
      const revision = node.resource?.revision ?? 1;
      const namespace = node.namespace ?? node.resource?.namespace ?? "default";
      if (!releaseName) return;
      this.activeTab = "helm";
      this.helmState = {
        loading: true,
        error: null,
        payload: null,
        releaseSubTab: "manifest",
        valuesRevealed: false,
        selectedDocIndex: -1
      };
      this.renderWorkspace();
      const res = await this.bridge.op(
        {
          op: "helm.release.get",
          context: node.context,
          namespace,
          params: {
            context: node.context,
            namespace,
            releaseName,
            revision
          }
        },
        { scope: "helm.release.get" }
      );
      if (res.stale) return;
      if (!res.response.ok) {
        this.showHelmLoading(false, res.response.error.message);
        return;
      }
      this.showHelmPayload({ kind: "release-get", data: res.response.data });
    }
    async openMinikubeStatus(context) {
      this.showHelmLoading(true, null);
      const res = await this.bridge.op(
        {
          op: "minikube.status",
          context,
          params: { context }
        },
        { scope: "minikube.status" }
      );
      if (res.stale) return;
      if (!res.response.ok) {
        this.showHelmLoading(false, res.response.error.message);
        return;
      }
      this.showHelmPayload({ kind: "minikube-status", data: res.response.data });
    }
    getTerminalView() {
      return this.terminalView;
    }
    getPortForwardsView() {
      return this.portForwardsView;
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
    async openTerminal(node, autoStart = true) {
      this.currentNode = node;
      this.activeTab = "terminal";
      this.renderWorkspace();
      await this.terminalView.openForPod(node, autoStart);
    }
    async openPortForwards(context) {
      this.activeTab = "port-forwards";
      this.renderWorkspace();
      await this.portForwardsView.refreshList(context);
    }
    addPortForwardSession(session) {
      this.portForwardsView.upsertSession(session);
      this.activeTab = "port-forwards";
      this.renderWorkspace();
    }
    async syncActiveSessions(context) {
      await Promise.all([
        this.terminalView.syncExistingSessions(context),
        this.portForwardsView.refreshList(context)
      ]);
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
      this.terminalView.dispose();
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
      if (actions.has("terminal") || this.terminalCount > 0 || this.terminalView.getSessionIds().length > 0 || this.activeTab === "terminal") {
        tabsList.push({
          id: "terminal",
          label: t(locale, "inspector.tabTerminal"),
          icon: "terminal",
          badge: this.terminalCount > 0 ? String(this.terminalCount) : void 0,
          render: () => this.terminalView.element
        });
      }
      if (this.portForwardCount > 0 || this.activeTab === "port-forwards") {
        tabsList.push({
          id: "port-forwards",
          label: t(locale, "inspector.tabPortForwards"),
          icon: "port-forward",
          badge: this.portForwardCount > 0 ? String(this.portForwardCount) : void 0,
          render: () => this.portForwardsView.element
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
      if (actions.has("helmGet") || this.helmState.payload !== null || this.helmState.loading || this.helmState.error !== null || this.activeTab === "helm") {
        tabsList.push({
          id: "helm",
          label: t(locale, "helm.tabTitle"),
          icon: "helm",
          render: () => this.renderHelmTab()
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
          } else if (tabId === "terminal" && this.terminalView.getSessionIds().length === 0) {
            void this.openTerminal(node, false);
          } else if (tabId === "port-forwards") {
            void this.portForwardsView.refreshList(node.context);
          } else if (tabId === "events" && this.eventsView.getEvents().length === 0) {
            void this.openEvents(node, false);
          } else if (tabId === "explain" && !this.explainResult && !this.explainLoading) {
            const initial = (node.resource?.kind ?? "pod").toLowerCase();
            void this.openExplain(node.context, initial === "context" ? "pod.spec" : initial);
          } else if (tabId === "cluster-info" && !this.clusterInfo && !this.clusterInfoLoading) {
            void this.openClusterInfo(node.context);
          } else if (tabId === "watches") {
            void this.watchesView.refreshList(node.context);
          } else if (tabId === "helm" && actions.has("helmGet") && !this.helmState.payload && !this.helmState.loading) {
            void this.openHelmReleaseGet(node);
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
        actions.has("terminal") ? h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            disabled: this.readOnlyMode,
            onClick: () => void this.openTerminal(dto)
          },
          createIcon("terminal", "", 12),
          t(locale, "action.terminal")
        ) : null,
        actions.has("exec") && this.onOpenExec ? h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            disabled: this.readOnlyMode,
            onClick: () => this.onOpenExec?.(dto)
          },
          createIcon("play", "", 12),
          t(locale, "action.exec")
        ) : null,
        actions.has("portForward") && this.onOpenPortForward ? h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            onClick: () => this.onOpenPortForward?.(dto)
          },
          createIcon("port-forward", "", 12),
          t(locale, "action.portForward")
        ) : null,
        actions.has("dashboard") && this.onOpenDashboard ? h(
          "button",
          {
            type: "button",
            className: "k8s-btn k8s-btn-xs",
            onClick: () => this.onOpenDashboard?.(dto.context)
          },
          createIcon("dashboard", "", 12),
          t(locale, "action.dashboard")
        ) : null,
        actions.has("cluster-info") ? h(
          "button",
          { type: "button", className: "k8s-btn k8s-btn-xs", onClick: () => void this.openClusterInfo(dto.context) },
          createIcon("cluster", "", 12),
          t(locale, "action.clusterInfo")
        ) : null,
        actions.has("helmGet") ? h(
          "button",
          { type: "button", className: "k8s-btn k8s-btn-xs k8s-btn-primary", onClick: () => void this.openHelmReleaseGet(dto) },
          createIcon("helm", "", 12),
          t(locale, "action.helmGet")
        ) : null,
        actions.has("minikubeStatus") ? h(
          "button",
          { type: "button", className: "k8s-btn k8s-btn-xs", onClick: () => void this.openMinikubeStatus(dto.context) },
          createIcon("info", "", 12),
          t(locale, "action.minikubeStatus")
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
          (w2) => !(hasHiddenSecretKey && w2 === "Secret values are never exposed in tree listings.")
        )
      ];
      const warningsBlock = renderedWarnings.length > 0 ? h(
        "div",
        { className: "k8s-info-warnings" },
        h("div", { className: "k8s-info-warnings-title" }, t(locale, "info.warningsTitle")),
        ...renderedWarnings.map((w2) => h("p", { className: "k8s-info-warning-item" }, w2))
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
    renderHelmTab() {
      return renderHelmInspectorView({
        locale: this.getLocale(),
        bridge: this.bridge,
        toasts: this.toasts,
        state: this.helmState,
        onSelectReleaseSubTab: (tab) => {
          this.helmState = { ...this.helmState, releaseSubTab: tab };
          this.renderWorkspace();
        },
        onToggleValuesReveal: () => {
          this.helmState = { ...this.helmState, valuesRevealed: !this.helmState.valuesRevealed };
          this.renderWorkspace();
        },
        onSelectPreviewDoc: (index) => {
          this.helmState = { ...this.helmState, selectedDocIndex: index };
          this.renderWorkspace();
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
    const totalActive = Object.values(data.activeResourceSummary).reduce((a, b3) => a + b3, 0);
    if (totalActive > 0 || data.steps.some((s15) => !s15.ok)) {
      const stepList = h(
        "ul",
        { className: "k8s-step-list" },
        ...data.steps.map(
          (s15) => h(
            "li",
            { className: s15.ok ? "k8s-step-ok" : "k8s-step-warn" },
            h("strong", { className: "k8s-mono" }, `${s15.step}: `),
            s15.detail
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
        paths.forEach((p2, idx) => {
          listHost.appendChild(
            h(
              "div",
              { className: "k8s-path-row" },
              h("span", { className: "k8s-mono k8s-path-text" }, p2),
              h(
                "button",
                {
                  type: "button",
                  className: "k8s-icon-btn",
                  title: "Remove",
                  attrs: { "aria-label": `Remove ${p2}` },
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
        orca: this.orca,
        toasts: this.toasts,
        getLocale: this.getLocale,
        onRefreshBranch: (nodeId) => {
          void this.refreshBranch(nodeId);
        },
        onCopyNodeName: (dto) => this.copyNodeName(dto),
        onMutationApplied: (dto) => {
          this.refreshParentOrBranch(dto);
        },
        onOpenExec: (dto) => this.openExecModal(dto),
        onOpenPortForward: (dto) => this.openPortForwardModal(dto),
        onOpenDashboard: (ctx) => this.openDashboard(ctx)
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
      const clustersChevron = h("span", null, createIcon("chevron-down", "", 12));
      const clustersScroll = h("div", { className: "k8s-pane-scroll" }, this.tree.element);
      let clustersCollapsed = false;
      const clustersToggle = h(
        "button",
        {
          type: "button",
          className: "k8s-section-toggle",
          attrs: { "aria-expanded": "true" },
          onClick: () => {
            clustersCollapsed = !clustersCollapsed;
            this.primaryContainer.classList.toggle("is-collapsed", clustersCollapsed);
            clustersScroll.hidden = clustersCollapsed;
            this.warningsHost.hidden = clustersCollapsed || this.warningsHost.childNodes.length === 0;
            clustersToggle.setAttribute("aria-expanded", clustersCollapsed ? "false" : "true");
            clear(clustersChevron);
            clustersChevron.appendChild(createIcon(clustersCollapsed ? "chevron-right" : "chevron-down", "", 12));
          }
        },
        clustersChevron,
        h("span", null, t(locale, "app.clusters"))
      );
      const explorerHeader = h(
        "div",
        { className: "k8s-pane-header" },
        clustersToggle,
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
        { className: "k8s-explorer-pane k8s-explorer-section is-clusters" },
        explorerHeader,
        this.warningsHost,
        clustersScroll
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
    getActiveNamespace() {
      return this.lastBootstrap?.activeNamespace ?? "default";
    }
    refreshHelmReleasesBranch() {
      const ctx = this.getActiveContext();
      if (!ctx) return;
      const helmGroupId = `${ctx}:group:helm-releases`;
      if (this.dtoById.has(helmGroupId)) {
        void this.refreshBranch(helmGroupId);
      }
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
      if (payload.activeContext) {
        void this.inspector.syncActiveSessions(payload.activeContext);
      }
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
      } else if (commandId === COMMAND_IDS.showPortForwards) {
        this.openPortForwardSessions();
      }
    }
    openExecModal(dto) {
      this.activeDialog?.close();
      this.activeDialog = openExecDialog({
        bridge: this.bridge,
        toasts: this.toasts,
        locale: this.getLocale(),
        readOnlyMode: this.readOnlyMode,
        node: dto
      });
    }
    openPortForwardModal(dto) {
      this.activeDialog?.close();
      this.activeDialog = openPortForwardDialog({
        bridge: this.bridge,
        toasts: this.toasts,
        locale: this.getLocale(),
        node: dto,
        onStarted: (session) => {
          this.splitView.setActivePane("secondary");
          this.inspector.addPortForwardSession(session);
        }
      });
    }
    openPortForwardSessions() {
      this.splitView.setActivePane("secondary");
      void this.inspector.openPortForwards(this.getActiveContext() || void 0);
    }
    openDashboard(contextName) {
      const context = contextName || this.getActiveContext();
      if (!context) {
        this.toasts.show({ message: t(this.getLocale(), "app.noContextsTitle"), tone: "warning" });
        return;
      }
      this.activeDialog?.close();
      this.activeDialog = openDashboardLauncher({
        bridge: this.bridge,
        orca: this.orca,
        toasts: this.toasts,
        locale: this.getLocale(),
        context
      });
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
          actions: ctx.isCurrent ? ["refresh-branch", "cluster-info", "dashboard", "show-events", "follow-events", "explain", "deleteContext", "copy-name", "show-info"] : ["useContext", "deleteContext", "copy-name", "show-info"],
          children: ctx.isCurrent ? EXPLORER_GROUP_SPECS.map((g2) => ({
            id: `${ctx.name}:group:${g2.key}`,
            kind: "group",
            label: g2.label,
            copyValue: g2.label,
            icon: g2.icon,
            expandable: true,
            expanded: false,
            context: ctx.name,
            namespace: effectiveNs,
            resource: { groupKey: g2.key, name: g2.label },
            actions: g2.key === "namespaces" || g2.key === "nodes" || g2.key === "custom-resources" ? ["refresh-branch", "get", "add-watch", "show-info"] : ["refresh-branch", "show-info"]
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
      const messages = structured && structured.length > 0 ? structured.map((w2) => w2.message) : fallbackMessages ?? [];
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
      const openInspector = (fn2) => {
        this.splitView.setActivePane("secondary");
        fn2();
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
        } else if (actionId === "terminal") {
          if (surface === "inline" && dto.kind !== "pod") continue;
          out.push({
            id: "terminal",
            label: t(locale, "action.terminal"),
            icon: "terminal",
            disabled: this.readOnlyMode,
            onSelect: () => openInspector(() => void this.inspector.openTerminal(dto))
          });
        } else if (actionId === "exec") {
          if (surface === "inline") continue;
          out.push({
            id: "exec",
            label: t(locale, "action.exec"),
            icon: "play",
            disabled: this.readOnlyMode,
            onSelect: () => this.openExecModal(dto)
          });
        } else if (actionId === "portForward") {
          if (surface === "inline") continue;
          out.push({
            id: "portForward",
            label: t(locale, "action.portForward"),
            icon: "port-forward",
            onSelect: () => this.openPortForwardModal(dto)
          });
        } else if (actionId === "dashboard") {
          if (surface === "inline") continue;
          out.push({
            id: "dashboard",
            label: t(locale, "action.dashboard"),
            icon: "dashboard",
            onSelect: () => this.openDashboard(dto.context)
          });
        } else if (actionId === "helmGet") {
          if (surface === "inline" && dto.kind !== "helm-revision") continue;
          out.push({
            id: "helmGet",
            label: t(locale, "action.helmGet"),
            icon: "helm",
            onSelect: () => openInspector(() => void this.inspector.openHelmReleaseGet(dto))
          });
        } else if (actionId === "helmRollback") {
          if (surface === "inline") continue;
          out.push({
            id: "helmRollback",
            label: t(locale, "action.helmRollback"),
            icon: "refresh",
            disabled: this.readOnlyMode,
            onSelect: () => {
              const releaseName = dto.resource?.release ?? dto.resource?.name ?? "";
              if (!releaseName) return;
              this.activeDialog?.close();
              this.activeDialog = openHelmRollbackDialog({
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                context: dto.context,
                namespace: dto.namespace ?? dto.resource?.namespace ?? "default",
                releaseName,
                initialRevision: dto.resource?.revision ?? 1,
                onSuccess: () => this.refreshHelmReleasesBranch()
              });
            }
          });
        } else if (actionId === "helmUninstall") {
          if (surface === "inline") continue;
          out.push({
            id: "helmUninstall",
            label: t(locale, "action.helmUninstall"),
            icon: "trash",
            danger: true,
            disabled: this.readOnlyMode,
            onSelect: () => {
              const releaseName = dto.resource?.release ?? dto.resource?.name ?? "";
              if (!releaseName) return;
              void openHelmUninstallDialog({
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                context: dto.context,
                namespace: dto.namespace ?? dto.resource?.namespace ?? "default",
                releaseName,
                onSuccess: () => this.refreshHelmReleasesBranch()
              });
            }
          });
        } else if (actionId === "minikubeStatus") {
          if (surface === "inline") continue;
          out.push({
            id: "minikubeStatus",
            label: t(locale, "action.minikubeStatus"),
            icon: "info",
            onSelect: () => openInspector(() => void this.inspector.openMinikubeStatus(dto.context))
          });
        } else if (actionId === "minikubeStart") {
          if (surface === "inline") continue;
          out.push({
            id: "minikubeStart",
            label: t(locale, "action.minikubeStart"),
            icon: "play",
            disabled: this.readOnlyMode,
            onSelect: () => {
              void openMinikubeActionDialog({
                action: "start",
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                context: dto.context,
                onSuccess: () => void this.refreshExplorer(true)
              });
            }
          });
        } else if (actionId === "minikubeStop") {
          if (surface === "inline") continue;
          out.push({
            id: "minikubeStop",
            label: t(locale, "action.minikubeStop"),
            icon: "stop",
            danger: true,
            disabled: this.readOnlyMode,
            onSelect: () => {
              void openMinikubeActionDialog({
                action: "stop",
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                context: dto.context,
                onSuccess: () => void this.refreshExplorer(true)
              });
            }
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

  // src/panel/views/helm-repos-explorer.ts
  var HelmReposExplorer = class {
    element;
    tree;
    bridge;
    splitView;
    toasts;
    announcer;
    getLocale;
    getActiveContext;
    getActiveNamespace;
    onShowHelmPayload;
    onShowHelmLoading;
    onReleaseMutated;
    bodyWrap;
    warningEl;
    chevronHost;
    toggleBtn;
    dtoById = /* @__PURE__ */ new Map();
    loadedIds = /* @__PURE__ */ new Set();
    rootDtos = [];
    collapsed = false;
    readOnlyMode = false;
    activeDialog = null;
    constructor(options) {
      this.bridge = options.bridge;
      this.splitView = options.splitView;
      this.toasts = options.toasts;
      this.announcer = options.announcer;
      this.getLocale = options.getLocale;
      this.getActiveContext = options.getActiveContext;
      this.getActiveNamespace = options.getActiveNamespace;
      this.onShowHelmPayload = options.onShowHelmPayload;
      this.onShowHelmLoading = options.onShowHelmLoading;
      this.onReleaseMutated = options.onReleaseMutated;
      const locale = this.getLocale();
      this.warningEl = h("div", { className: "k8s-helm-warning-banner", hidden: true });
      this.tree = new Tree({
        ariaLabel: t(locale, "helm.reposTitle"),
        emptyLabel: t(locale, "helm.reposEmpty"),
        onSelect: (node) => {
          this.announcer.announce(node.label);
        },
        onActivate: (node) => {
          const dto = this.dtoById.get(node.id);
          if (dto && (dto.kind === "helm-chart" || dto.kind === "helm-chart-version")) {
            void this.inspectChart(dto);
          }
        },
        onToggleExpand: (node, expanded) => {
          const dto = this.dtoById.get(node.id);
          if (dto) dto.expanded = expanded;
          if (!expanded || !dto || !dto.expandable) return;
          if (this.loadedIds.has(dto.id)) return;
          void this.loadChildren(dto);
        },
        getContextActions: (node) => {
          const dto = this.dtoById.get(node.id);
          return dto ? this.buildActions(dto, "context") : [];
        }
      });
      this.chevronHost = h("span", null, createIcon("chevron-down", "", 12));
      this.toggleBtn = h(
        "button",
        {
          type: "button",
          className: "k8s-section-toggle",
          attrs: { "aria-expanded": "true" },
          onClick: () => this.setSectionCollapsed(!this.collapsed)
        },
        this.chevronHost,
        h("span", null, t(locale, "helm.reposTitle"))
      );
      const header = h(
        "div",
        { className: "k8s-pane-header" },
        this.toggleBtn,
        h(
          "div",
          { className: "k8s-pane-header-actions" },
          h(
            "button",
            {
              type: "button",
              className: "k8s-icon-btn",
              title: t(locale, "helm.chartTools"),
              attrs: { "aria-label": t(locale, "helm.chartTools") },
              dataset: { action: "helm-chart-tools" },
              onClick: () => this.openChartTools()
            },
            createIcon("helm", "", 13)
          ),
          h(
            "button",
            {
              type: "button",
              className: "k8s-icon-btn",
              title: t(locale, "helm.reposRefresh"),
              attrs: { "aria-label": t(locale, "helm.reposRefresh") },
              dataset: { action: "helm-repos-refresh" },
              onClick: () => void this.refreshRepos()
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
      this.bodyWrap = h(
        "div",
        { className: "k8s-pane-scroll" },
        this.warningEl,
        this.tree.element
      );
      this.element = h(
        "section",
        {
          className: "k8s-explorer-section is-helm-repos",
          attrs: { "aria-label": t(locale, "helm.reposTitle") }
        },
        header,
        this.bodyWrap
      );
    }
    setReadOnlyMode(readOnly) {
      this.readOnlyMode = readOnly;
      this.syncTree();
    }
    setSectionCollapsed(collapsed) {
      this.collapsed = collapsed;
      this.element.classList.toggle("is-collapsed", collapsed);
      this.bodyWrap.hidden = collapsed;
      this.toggleBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      clear(this.chevronHost);
      this.chevronHost.appendChild(createIcon(collapsed ? "chevron-right" : "chevron-down", "", 12));
    }
    collapseAll() {
      const clearExpanded = (list) => {
        for (const item of list) {
          item.expanded = false;
          if (item.children) clearExpanded(item.children);
        }
      };
      clearExpanded(this.rootDtos);
      this.tree.collapseAll();
    }
    async loadRepos() {
      this.loadedIds.clear();
      const res = await this.bridge.op(
        { op: "helm.repos.list" },
        { scope: "helm.repos.list", bindEpoch: false }
      );
      if (res.stale) return;
      if (!res.response.ok) {
        if (res.response.error.code !== "NOT_IMPLEMENTED") {
          this.showWarning(res.response.error.message);
        }
        this.rootDtos = [];
        this.syncTree();
        return;
      }
      const data = res.response.data;
      const repos = Array.isArray(data?.repos) ? data.repos : [];
      const warnings = Array.isArray(data?.warnings) ? data.warnings : [];
      const nodes = Array.isArray(data?.nodes) ? data.nodes : [];
      const missingRepos = repos.filter((r) => !r.indexExists);
      if (warnings.length > 0) {
        this.showWarning(warnings.join(" "));
      } else if (missingRepos.length > 0) {
        this.showWarning(
          `${missingRepos.map((r) => `${r.name}-index.yaml`).join(", ")}: ${t(this.getLocale(), "helm.reposMissingIndex")}`
        );
      } else {
        this.showWarning(null);
      }
      this.rootDtos = nodes;
      this.syncTree();
    }
    async refreshRepos() {
      const locale = this.getLocale();
      this.loadedIds.clear();
      const res = await this.bridge.op(
        { op: "helm.repos.refresh" },
        { scope: "helm.repos.refresh", bindEpoch: false }
      );
      if (res.stale) return;
      if (!res.response.ok) {
        this.toasts.show({ message: res.response.error.message, tone: "error" });
        return;
      }
      const data = res.response.data;
      this.rootDtos = data.nodes ?? [];
      this.tree.collapseAll();
      this.syncTree();
      if (data.warnings && data.warnings.length > 0) {
        this.showWarning(data.warnings.join(" "));
      } else {
        this.showWarning(null);
      }
      this.toasts.show({ message: t(locale, "helm.reposRefreshed"), tone: "success" });
    }
    openChartTools(initialTool, prefill) {
      this.activeDialog?.close();
      this.activeDialog = openHelmChartToolsDialog({
        bridge: this.bridge,
        toasts: this.toasts,
        locale: this.getLocale(),
        readOnlyMode: this.readOnlyMode,
        context: this.getActiveContext(),
        namespace: this.getActiveNamespace(),
        initialTool,
        prefill,
        onResult: (payload) => {
          this.splitView.setActivePane("secondary");
          this.onShowHelmPayload(payload);
        },
        onReleaseMutated: () => this.onReleaseMutated?.()
      });
    }
    dispose() {
      this.activeDialog?.close();
      this.activeDialog = null;
      this.tree.dispose();
    }
    showWarning(message) {
      if (!message) {
        this.warningEl.hidden = true;
        this.warningEl.textContent = "";
        return;
      }
      this.warningEl.textContent = message;
      this.warningEl.hidden = false;
    }
    async loadChildren(dto) {
      dto.state = "loading";
      dto.stateMessage = void 0;
      this.syncTree();
      const res = await this.bridge.op(
        {
          op: "helm.repos.getChildren",
          params: {
            nodeId: dto.id,
            nodeKind: dto.kind,
            repoName: dto.resource?.repoName,
            chartName: dto.resource?.chartName
          }
        },
        { scope: `helm.repos.children:${dto.id}`, bindEpoch: false }
      );
      if (res.stale) return;
      if (!res.response.ok) {
        dto.state = "failed";
        dto.stateMessage = res.response.error.message;
        dto.children = [];
        this.syncTree();
        return;
      }
      const data = res.response.data;
      if (data.warning && data.nodes.length === 0) {
        dto.state = "failed";
        dto.stateMessage = data.warning;
        dto.children = [];
        this.showWarning(data.warning);
        this.syncTree();
        return;
      }
      this.loadedIds.add(dto.id);
      dto.children = data.nodes;
      dto.state = data.nodes.length === 0 ? "empty" : "idle";
      dto.stateMessage = data.warning;
      this.syncTree();
    }
    async inspectChart(dto) {
      const chartRef = dto.resource?.chartRef;
      if (!chartRef) return;
      this.splitView.setActivePane("secondary");
      this.onShowHelmLoading(true, null);
      const res = await this.bridge.op(
        {
          op: "helm.inspectChart",
          params: {
            chartRef,
            version: dto.kind === "helm-chart-version" ? dto.resource?.chartVersion : void 0
          }
        },
        { scope: "helm.inspectChart", bindEpoch: false }
      );
      if (res.stale) return;
      if (!res.response.ok) {
        this.onShowHelmLoading(false, res.response.error.message);
        return;
      }
      this.onShowHelmPayload({ kind: "inspect-chart", data: res.response.data });
    }
    async fetchValues(dto) {
      const chartRef = dto.resource?.chartRef;
      if (!chartRef) return;
      this.splitView.setActivePane("secondary");
      this.onShowHelmLoading(true, null);
      const res = await this.bridge.op(
        {
          op: "helm.fetchValues",
          params: {
            chartRef,
            version: dto.kind === "helm-chart-version" ? dto.resource?.chartVersion : void 0
          }
        },
        { scope: "helm.fetchValues", bindEpoch: false }
      );
      if (res.stale) return;
      if (!res.response.ok) {
        this.onShowHelmLoading(false, res.response.error.message);
        return;
      }
      this.onShowHelmPayload({ kind: "fetch-values", data: res.response.data });
    }
    buildActions(dto, surface) {
      const locale = this.getLocale();
      const out = [];
      const chartRef = dto.resource?.chartRef;
      const version = dto.kind === "helm-chart-version" ? dto.resource?.chartVersion : void 0;
      for (const actionId of dto.actions) {
        if (actionId === "refresh-branch") {
          out.push({
            id: "refresh-branch",
            label: t(locale, "helm.reposRefresh"),
            icon: "refresh",
            onSelect: () => void this.refreshRepos()
          });
        } else if (actionId === "helmInspectChart") {
          if (surface === "inline") continue;
          out.push({
            id: "helmInspectChart",
            label: t(locale, "action.helmInspectChart"),
            icon: "info",
            onSelect: () => void this.inspectChart(dto)
          });
        } else if (actionId === "helmFetchValues") {
          if (surface === "inline") continue;
          out.push({
            id: "helmFetchValues",
            label: t(locale, "action.helmFetchValues"),
            icon: "download",
            onSelect: () => void this.fetchValues(dto)
          });
        } else if (actionId === "helmTemplate" || actionId === "helmTemplatePreview" || actionId === "helmDryRun") {
          if (surface === "inline") continue;
          const mode = actionId === "helmTemplate" ? "template" : actionId === "helmTemplatePreview" ? "templatePreview" : "dryRun";
          const labelKey = actionId === "helmTemplate" ? "action.helmTemplate" : actionId === "helmTemplatePreview" ? "action.helmTemplatePreview" : "action.helmDryRun";
          out.push({
            id: actionId,
            label: t(locale, labelKey),
            icon: actionId === "helmDryRun" ? "play" : "file",
            onSelect: () => {
              this.activeDialog?.close();
              this.activeDialog = openHelmRenderDialog({
                mode,
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                context: this.getActiveContext(),
                namespace: this.getActiveNamespace(),
                initialChartRef: chartRef,
                initialVersion: version,
                onResult: (payload) => {
                  this.splitView.setActivePane("secondary");
                  this.onShowHelmPayload(payload);
                }
              });
            }
          });
        } else if (actionId === "helmInstall") {
          if (surface === "inline") continue;
          out.push({
            id: "helmInstall",
            label: t(locale, "action.helmInstall"),
            icon: "plus",
            disabled: this.readOnlyMode,
            onSelect: () => {
              this.activeDialog?.close();
              this.activeDialog = openHelmInstallDialog({
                bridge: this.bridge,
                toasts: this.toasts,
                locale,
                readOnlyMode: this.readOnlyMode,
                context: this.getActiveContext(),
                namespace: this.getActiveNamespace(),
                initialChartRef: chartRef,
                initialVersion: version,
                onSuccess: () => this.onReleaseMutated?.()
              });
            }
          });
        } else if (actionId === "helmFetch") {
          if (surface === "inline") continue;
          out.push({
            id: "helmFetch",
            label: t(locale, "action.helmFetch"),
            icon: "download",
            disabled: this.readOnlyMode,
            onSelect: () => this.openChartTools("fetch", {
              chartRef,
              version: dto.resource?.chartVersion
            })
          });
        } else if (actionId === "helmInsertReq") {
          if (surface === "inline") continue;
          out.push({
            id: "helmInsertReq",
            label: t(locale, "action.helmInsertReq"),
            icon: "plus",
            disabled: this.readOnlyMode,
            onSelect: () => this.openChartTools("insertDependency", {
              chartName: dto.resource?.chartName,
              version: dto.resource?.chartVersion,
              repositoryUrl: dto.resource?.repositoryUrl
            })
          });
        } else if (actionId === "copy-name") {
          out.push({
            id: "copy-name",
            label: t(locale, "action.copyName"),
            icon: "copy",
            onSelect: () => {
              const val = dto.copyValue || dto.label;
              const ok = copyTextSync(val);
              this.toasts.show({
                message: ok ? t(locale, "toast.copied", val) : t(locale, "toast.copyFailed"),
                tone: ok ? "success" : "warning"
              });
            }
          });
        }
      }
      return out;
    }
    syncTree() {
      this.dtoById.clear();
      const convert = (dto) => {
        this.dtoById.set(dto.id, dto);
        return {
          id: dto.id,
          label: dto.label,
          description: dto.description,
          tooltip: dto.tooltip,
          icon: dto.icon,
          tone: dto.tone,
          expandable: dto.expandable,
          expanded: dto.expandable ? this.tree.isExpanded(dto.id) || Boolean(dto.expanded) : false,
          state: dto.state,
          stateMessage: dto.stateMessage,
          inlineActions: this.buildActions(dto, "inline"),
          children: dto.children ? dto.children.map(convert) : void 0
        };
      };
      this.tree.setNodes(this.rootDtos.map(convert));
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
          explorerRef?.inspector.syncTheme();
        })
      );
      disposables.push(
        orca.on("editor.typography.changed", (typography) => {
          applyEditorTypography(typography);
          explorerRef?.inspector.syncTypography();
        })
      );
      if (orca.host.has("editor.readTypography")) {
        void orca.host.call("editor.readTypography").then((typography) => {
          if (typography) {
            applyEditorTypography(typography);
            explorerRef?.inspector.syncTypography();
          }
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
    let helmReposRef = null;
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
        helmReposRef?.setReadOnlyMode(settings.readOnlyMode);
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
    const helmRepos = new HelmReposExplorer({
      bridge,
      splitView,
      toasts,
      announcer,
      getLocale: () => bridge.getLocale(),
      getActiveContext: () => explorer.getActiveContext(),
      getActiveNamespace: () => explorer.getActiveNamespace(),
      onShowHelmPayload: (payload) => explorer.inspector.showHelmPayload(payload),
      onShowHelmLoading: (loading, error) => explorer.inspector.showHelmLoading(loading, error),
      onReleaseMutated: () => explorer.refreshHelmReleasesBranch()
    });
    helmReposRef = helmRepos;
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
            title: t(locale, "toolbar.portForwards"),
            attrs: { "aria-label": t(locale, "toolbar.portForwards") },
            onClick: () => explorer.openPortForwardSessions()
          },
          createIcon("port-forward", "", 14)
        ),
        h(
          "button",
          {
            type: "button",
            className: "k8s-icon-btn",
            title: t(locale, "toolbar.dashboard"),
            attrs: { "aria-label": t(locale, "toolbar.dashboard") },
            onClick: () => explorer.openDashboard()
          },
          createIcon("dashboard", "", 14)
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
    const explorerStack = h(
      "div",
      { className: "k8s-explorer-stack" },
      explorer.primaryContainer,
      helmRepos.element
    );
    splitView.primaryPane.appendChild(explorerStack);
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
        helmRepos.setReadOnlyMode(settings.readOnlyMode);
        explorer.inspector.syncWatchSetting(settings.enableWatchStream);
      })
    );
    disposables.push(
      bridge.onEvent("k8s:status", (status) => {
        readOnlyBadge.hidden = !status.readOnlyMode;
        explorer.setReadOnlyMode(status.readOnlyMode);
        helmRepos.setReadOnlyMode(status.readOnlyMode);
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
    const refresh = async (forceReload = false) => {
      await explorer.refreshExplorer(forceReload);
      if (bridge.isConnectedToHost()) {
        await helmRepos.loadRepos();
      }
    };
    if (bridge.isConnectedToHost()) {
      void refresh(false);
    }
    return {
      bridge,
      explorer,
      helmRepos,
      inspector: explorer.inspector,
      tree: explorer.tree,
      splitView,
      toasts,
      refresh,
      dispose: () => {
        explorer.dispose();
        helmRepos.dispose();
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
