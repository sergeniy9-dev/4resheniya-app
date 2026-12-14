import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
// Explicit model-only gate. Browser/WebGL scenarios are separate and never
// implicitly load fixtures into a user's existing browser profile.
const checks=[
 'check-benchmark-placement','check-device-placement','check-device-wall-mount',
 'check-legacy-hidden-status','check-route-embedding','check-storage-errors',
 'check-vision-ceiling-release','check-vision-construction-scenarios',
 'check-vision-library-model','check-vision-outputs','check-vision-pdf-geometry',
 'check-vision-services-model','check-vision-showroom','check-vision-switch-model',
 'check-vision-underlay-model','check-wall-finish-selection',
 'check-wall-inspection-cut','check-wall-material-library',
 'check-service-gravity-profile','check-finish-floor-datum',
 'check-floor-route-binding',
 'check-planning-overview',
 'check-floor-pour',
 'check-room-rename',
 'check-project-guidance',
 'check-window-consistency',
 'check-project-context',
 'check-floor-level-impact',
 'check-wall-route-binding',
 'check-object-elevation',
 'check-mounting-nodes',
 'check-drainage-nodes',
 'check-tour-inventory',
 'check-water-components',
 'check-filter-service',
 'check-water-meter',
 'check-water-assembly',
 'check-equipment-manipulation','check-fixture-connections','check-assembly-library',
];
const failed=[];
for(const check of checks){
 const result=spawnSync(process.execPath,[fileURLToPath(new URL(`${check}.mjs`,import.meta.url))],{stdio:'inherit'});
 if(result.error||result.status!==0){failed.push(check);if(result.error)console.error(result.error.message);}
}
console.log(`VISION core: ${checks.length-failed.length}/${checks.length} passed`);
if(failed.length){console.error('Failed:',failed.join(', '));process.exitCode=1;}
