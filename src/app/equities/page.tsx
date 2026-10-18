import {equityList} from "@/lib/equities";
import {EquitiesDiscovery} from "@/components/equities-discovery";
import './discovery-refinement.css';
export default async function Equities(){return <EquitiesDiscovery rows={await equityList()}/>;}
