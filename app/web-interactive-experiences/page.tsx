import {CapabilityPage} from '@/components/marketing/CapabilityPage';
import {getCapability} from '@/lib/marketing/capabilities';
import {pageMetadata} from '@/lib/marketing/seo';
const capability=getCapability('experiences');
export const metadata=pageMetadata(capability.title,capability.description,capability.path);
export default function Page(){return <CapabilityPage capability={capability}/>;}
