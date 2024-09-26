#version 330
/*
Mam pomysł, jak można by było to zaprogramować (ale nie wiem czy na pewno tak to zrobili twórcy).
Kiedyś bawiłem się trochę konceptem zwanym ray marching, gdzie geometria 3d nie jest reprezentowana przez trójkąty, a wszyskto jest opisane za pomocą funkcji matematycznych.
Funkcjie dla każdego elementu świata można "dodawać" i "odejmować". (tak naprawdę używa się `min()` do "dodawania" objętości a `max()` do odejmowania)
Dzięki temu można be większych kosztów dynamicznie zmieniać geometię całego otoczenia, szczególnie gdy operacje dla każdego piksela wykonuje GPU
*/
precision mediump float;

const float EPSILON = .0001;
const float MAX_MARCHING_STEPS = 10000;
const float END = 100000;

const float aspectRatio = 16.0/9.0;
const float viewportHeight = 2f;
const float viewportWidth = viewportHeight*aspectRatio;
const float focalLength = 1f;


// standard
uniform vec2 u_resolution;
uniform float u_time;
// custom
uniform vec3 viewEye;
uniform vec3 viewCenter;

out vec4 FragColor;


mat4 viewMatrix(vec3 eye, vec3 center, vec3 up) {
	vec3 f = normalize(center - eye);
	vec3 s = normalize(cross(up, f));
	vec3 u = normalize(cross(f, s));
	return mat4(
		vec4(s, 0.0),
		vec4(u, 0.0),
		vec4(-f, 0.0),
		vec4(0.0, 0.0, 0.0, 1)
	);
}


float sdBox(vec3 p, vec3 pos, vec3 s) // point, boxPos, boxSize
{
    vec3 d = abs(p-pos)-s;
    return length(max(d,0)) + min(max(d.x, max(d.y,d.z)),0);
}

float sdSphere(vec3 p, vec3 pos, float r)
{
    return length(p - pos) - r;
}

float sdPlane(vec3 p, vec3 n, float h)
{
    return dot(p, n) + h;
}

float sdTorus( vec3 p, vec3 pos, vec2 t)
{
  p -= pos;
  vec2 q = vec2(length(p.xz)-t.x,p.y); 
  return length(q)-t.y;
}

float infiniteRect(vec2 p, vec2 pos, vec2 s)
{
    vec2 d = abs(p.xy-pos)-s;
    return max(d.y,d.x);
}
// float sdNoiseSphere(vec3 p, vec3 s, float r)
// {
//     float displacement = sin(5*p.x+u_time) * sin(5*p.y+u_time) * sin(5*p.z+u_time);
//     return sdSphere(p, s, r) + displacement;
// }
vec3 infRepeat(vec3 p, vec3 size)
{
    return mod(p+size, 2.0*size) - size;
}

float unionSDF(float distA, float distB){return min(distA, distB);}
float diffSDF(float distA, float distB){return max(distA, distB);}


float sdCross(vec3 p, float size)
{
    return unionSDF(
        infiniteRect(p.xy, vec2(0),vec2(size)),
        unionSDF(
            infiniteRect(p.xz, vec2(0),vec2(size)),
            infiniteRect(p.yz, vec2(0),vec2(size))
        )
    );
}

float mengerSponge()
{
    return 0;
}

float sceneSDF(vec3 p)
{
    float d = sdBox(p,vec3(0,0,0), vec3(3));
    float size = 1;
    
    for(int i=0;i<7;i++)
    {
        p = infRepeat(p, vec3(size*3));
        d = diffSDF(d, -sdCross(p, size));
        
        size /=3;
    }
    
    return d;
    
}

float rayMarch(vec3 eye, float start, vec3 viewRayDirection, out vec3 point)
{
    float depth = start;
    for(int i=0;i<MAX_MARCHING_STEPS;i++)
    {
        point = eye+depth*viewRayDirection;
        float dist = sceneSDF(point);
        if(dist<EPSILON)
            return depth;
        
        depth += dist;

        if(depth >= END)
            return END;
    }
    return END;
}

float getAO(vec3 pos, vec3 norm) {
    float AO_SAMPLES = 10.0;
    float AO_FACTOR = 1.0;
    float result = 1.0;
    float s = -AO_SAMPLES;
    float unit = 1.0 / AO_SAMPLES;
    for (float i = unit; i < 1.0; i += unit) {
        result -= pow(1.6, i * s) * (i - sceneSDF(pos + i * norm)*.9);
    }
    return result * AO_FACTOR;
}


float softShadow(vec3 ro, vec3 dr, float mint, float maxt,float k)
{
    float res = 1.0;
    float t = mint;
    float ph = 1e10;
    for(int i=0;i<32;i++)
    {
        float h = sceneSDF(ro+dr*t);
        
        float y = (i==0)?0.0 : h*h/(2.0*ph);
        float d = sqrt(h*h-y*y);
        res = min(res, k*d/max(0.0, t-y));
        ph = h;
        t += h;
        
        if(res<EPSILON || t>maxt) break;
    }
    res = clamp(res, 0.0, 1.0);
    return res*res*(3.0-2.0*res);
}

vec3 estaminateNormal(vec3 p)
{
    return normalize(vec3(
        sceneSDF(vec3(p.x+EPSILON, p.y,p.z)) - sceneSDF(vec3(p.x-EPSILON,p.y,p.z)),
        sceneSDF(vec3(p.x, p.y+EPSILON,p.z)) - sceneSDF(vec3(p.x,p.y-EPSILON,p.z)),
        sceneSDF(vec3(p.x, p.y,p.z+EPSILON)) - sceneSDF(vec3(p.x,p.y,p.z-EPSILON))
    ));
}

float calcAttenuation(float r, float f, float d)
{
    float denom = d/r+1.0;
    float attenuation = 1.0/(denom*denom);
    float t = (attenuation-f) / (1.0-f);
    return max(t,0.0);
}

const vec3 sunPos = vec3(10);
const float lightAttenuation = 0.01;
const float lightRadious = 5f;
const float ambientIntensity = .15;
const vec3 lightIntensity = vec3(.7);
const float shininessFactor = 64; // greater -> smaller highlight
vec3 phongReflect(vec3 point, vec3 ambientColor, vec3 diffuseColor, vec3 specularColor)
{
    vec3 normal = -estaminateNormal(point);
    vec3 point2light = normalize(sunPos - point);
    
    
    float lightDist = distance(point, sunPos);
    vec3 lightDir = -point2light;//vec3(1,0,0); 
    
    float shadowed = softShadow(sunPos, lightDir, EPSILON*1.1, 1, 32);
    float diffuse = clamp(dot(normal, lightDir),0.0,1.0) * shadowed;

    float specularIntensity = 0;
    if(dot(point2light,normal)>0)
    {
        vec3 point2camera = normalize(viewEye - point);
        vec3 reflection = reflect(point2light, normal) * getAO(point, normal);
        // Href faster but less accurate
        // vec3 Hreflection = (point2light+point2camera)/2.f; 
    
        specularIntensity = clamp(dot(point2camera, reflection), 0, 1);
        specularIntensity = pow(specularIntensity, shininessFactor);
    }
    
    
    return (ambientIntensity*ambientColor + diffuse*diffuseColor + specularIntensity*specularColor);    
}

void main()
{   
    vec2 uv = gl_FragCoord.xy / u_resolution.xy - 0.5;
    uv *= viewportHeight;
    uv.x *= u_resolution.x / u_resolution.y; 

    vec3 camForward = normalize(viewCenter-viewEye);
    vec3 camRight = normalize(cross(vec3(0,1,0), camForward));
    vec3 camUp = normalize(cross(camForward, camRight));
    
    vec3 pixelDir = normalize(uv.x*camRight + uv.y*camUp - focalLength*camForward);
    //vec3 pixelDir = (viewMatrix(viewEye, viewCenter, vec3(0,1,0)) * vec4(uv,focalLength,0)).xyz;
    
    vec3 point;
    float st = rayMarch(viewEye, 0.01, pixelDir, point);
    
    FragColor = vec4(vec3(0.66,0.78,0.96), 1.0);
    vec3 specularCol = vec3(0.75);
    if(st!=END)
    {
        // FragColor.x = 255;
        FragColor.xyz = phongReflect(point, FragColor.xyz, vec3(1,0.6,0.3), specularCol);    
        // FragColor = vec4(estaminateNormal(point),1.0);
    }
    
}