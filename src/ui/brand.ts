import ai from '../assets/brand/red-hat-ai.png';
import playbooks from '../assets/brand/ansible-playbooks.png';
import deviceEdge from '../assets/brand/device-edge.png';
import edgeManager from '../assets/brand/edge-manager.png';
import openshift from '../assets/brand/openshift.png';
import mesh from '../assets/brand/openshift-service-mesh.png';
import virt from '../assets/brand/openshift-virtualization.png';
import quarkus from '../assets/brand/quarkus.png';
import operator from '../assets/brand/operator.png';
import rhel from '../assets/brand/rhel.png';
import satellite from '../assets/brand/satellite.png';
import lightspeed from '../assets/brand/lightspeed.png';
import acm from '../assets/brand/acm.png';
import acs from '../assets/brand/acs.png';
import pipelines from '../assets/brand/openshift-pipelines.png';
import tas from '../assets/brand/trusted-artifact-signer.png';
import tpa from '../assets/brand/trusted-profile-analyzer.png';
import kafka from '../assets/brand/kafka.png';
import imageMode from '../assets/brand/image-mode.png';
import { OPEN_EDITION } from '../edition';

/**
 * Official Red Hat technology icons (unmodified, see src/assets/brand/SOURCE.json).
 * content.json refers to them by key; unknown keys resolve to undefined (no icon).
 * The general edition has none, so every key resolves to undefined.
 */
const ICONS: Record<string, string> = OPEN_EDITION ? {} : {
  'red-hat-ai': ai, 'ansible-playbooks': playbooks, 'device-edge': deviceEdge, 'edge-manager': edgeManager,
  openshift, 'openshift-service-mesh': mesh, 'openshift-virtualization': virt, quarkus, operator,
  'rhel': rhel, 'satellite': satellite, 'lightspeed': lightspeed, 'acm': acm, 'acs': acs, 'openshift-pipelines': pipelines, 'trusted-artifact-signer': tas, 'trusted-profile-analyzer': tpa, 'kafka': kafka, 'image-mode': imageMode,
};
export const brandIcon = (key?: string | null): string | undefined => (key && Object.prototype.hasOwnProperty.call(ICONS, key) ? ICONS[key] : undefined);
