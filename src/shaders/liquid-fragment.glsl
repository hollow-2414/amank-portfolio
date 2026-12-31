uniform float uTime;
varying vec2 vUv;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){float n=noise(vUv*4.0+uTime*.08);float glow=smoothstep(.15,.85,n);gl_FragColor=vec4(vec3(.08,.18,.10)+vec3(.08,.16,.09)*glow,.32);}
