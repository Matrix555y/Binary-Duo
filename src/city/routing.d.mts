export type Point=[number,number]
export type Profile='foot-walking'|'cycling-regular'|'driving-car'|'air'
export interface Route {
 source:'ors'|'prebaked'|'air'
 provider?:'OSRM'|'ORS'
 geometry:{type:'LineString',coordinates:Point[]}
 distanceM:number
 durationS:number
 steps: {text:string,distanceM:number,durationS:number,wayPointIndex:number}[]
}
export function distance(a:Point,b:Point):number
export function validPoint(a:unknown):a is Point
export function validRoute(a:unknown):a is Route
export function routeKey(profile:Profile,coordinates:Point[]):string
export function air(coordinates:Point[]):Route
