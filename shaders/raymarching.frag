#version 330

precision mediump float;

const float EPSILON = .001;
const float MAX_MARCHING_STEPS = 10000;
const float END = 100000;

const float aspectRatio = 16.0/9.0;
const float viewportHeight = 2f;
const float viewportWidth = viewportHeight*aspectRatio;
const float focalLength = 1f;

const vec3 cameraSpaceLightPos=vec3(50,50,50);
const float lightAttenuation = 0.01;
const float lightRadious = 5f;
const float shininessFactor = 0.8;
const vec4 ambientIntensity = vec4(vec3(0.2),1);
const vec4 lightIntensity = vec4(vec3(.7),1);

// standard
uniform vec2 u_resolution;
uniform float time;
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

float boxSDF(vec3 p, vec3 b, vec3 s) // point, boxPos, boxSize
{
    vec3 d = abs(p)-s;
    return length(max(d,0)) + min(max(d.x, max(d.y,d.z)),0);
}

float sphereSDF(vec3 p, vec3 s, float r)
{
    float dist = distance(p,s);
    return dist - r;
}

float unionSDF(float distA, float distB){return min(distA, distB);}
float diffSDF(float distA, float distB){return max(distA, distB);}

float sceneSDF(vec3 p)
{
    return unionSDF(
        boxSDF(p,vec3(2),vec3(1)), 
        sphereSDF(p, vec3(1,0,0), 1)
    );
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

// vec4 phongReflect(vec3 viewDir, vec3 point, vec4 diffuseColor, vec4 specularColor)
// {
//     vec3 lightDir = point - cameraSpaceLightPos;
//     float lightDist = length(lightDir);
//     lightDir = normalize(lightDir);
//     float atten = 1;//calcAttenuation(lightRadious, lightAttenuation, lightDist);
//     vec4 attenIntensity = atten*lightIntensity;

    
    
//     vec3 normal = estaminateNormal(point);

//     return ambient + diffuse + specular;    
// }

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
    
    FragColor = vec4(vec3(0.1), 1.0);
    vec4 specularCol = vec4(vec3(0.25),1.0);
    if(st!=END)
    {
        // FragColor.x = 255;
        //FragColor = phongReflect( normalize(cameraDir), pixelDir, vec4(1,0.6,0.3,1), specularCol);    
        vec3 norm = estaminateNormal(point);
        FragColor.xyz = norm;
    }
    
}