// Re:Alma — optical study. No image textures. A circular red filter
// stands between ten parallel plates under strips of studio light.
#include <metal_stdlib>
using namespace metal;

struct Params { uint width, height, frame, period, samples; };
constant float PI = 3.14159265359;
constant float3 paper = float3(.946,.902,.839);
constant float3 ember = float3(.94,.012,.002);
constant float radius = 1.095;
constant float thickness = .055;

float line(float position, float center, float width, float feather) {
    return 1.-smoothstep(width, width+feather, abs(position-center));
}

float fresnel(float cosine){
    float a = 1.-saturate(cosine);
    return .041+.959*a*a*a*a*a;
}

float hash(uint x) {
    x ^= x >> 16; x *= 0x7feb352du; x ^= x>>15; x*=0x846ca68bu;
    return float(x ^ (x>>16)) * (1./4294967296.);
}

// The soft boxes and black flags move in the reflections as the lens travels.
float3 studio(float3 ray, float3 pos) {
    float u = ray.x*1.57 + pos.x*.21 + pos.z*.09;
    float v = ray.y*1.35 + pos.y*.19 - pos.z*.062;
    float3 result = paper*(.0012+.019*smoothstep(-.3,.48,v));
    result+=paper*(2.5*line(v-.09*u,.63,.036,.032)+
                   .83*line(u-v*.28,-.45,.051,.051)+
                   1.5*line(u+v*.12,.69,.017,.014)+
                   1.8*line(u+v*.21,1.38,.027,.026)+
                   .62*line(u+.10*v,-1.54,.042,.008));
    result+=float3(.85,.9,1.)*1.2*line(v-.05*u,-.71,.015,.019);
    return result;
}

// Analytic finite cylinder. The polished rim picks up the overhead softbox
// and the dark flag on the right. Return its nearest surface, if any.
float3 filterColor(float3 ro, float3 rd, float lift, thread bool &hit) {
    ro.y -= lift;
    float z = rd.z < 0 ? thickness : -thickness;
    float t = (z-ro.z)/rd.z;
    float3 p = ro + rd*t;
    float r = length(p.xy);
    float3 n = float3(0,0,sign(z));
    float3 col = ember;
    hit = false;
    if(r <= radius && t>0) {
        hit=true;
        float edge = radius - r;
        float3 normal = normalize(float3(p.xy,0));
        float bevel = 1.-smoothstep(.0,.015,edge);
        n = normalize(mix(n, normal, .84*bevel));
        float spot = smoothstep(-.9,.9,p.y-.48*p.x);
        col *= .38+.62*spot;
        col += float3(.165,.004,.001)*smoothstep(.55,1.1,r);
        col *= .68+.32*smoothstep(.002,.022,edge);
        col += float3(.42,.055,.008)*line(edge,.024,.001,.006);
    } else {
        float a = dot(rd.xy,rd.xy);
        float b = dot(ro.xy,rd.xy);
        float c = dot(ro.xy,ro.xy)-radius*radius;
        float d=b*b-a*c;
        if(d<0 || a<.00001) return 0;
        t = (-b-sqrt(d))/a;
        p=ro+t*rd;
        if(t<=0 || abs(p.z)>thickness) return 0;
        hit=true;
        n=normalize(float3(p.xy,0));
        float bevel=smoothstep(thickness-.012,thickness,abs(p.z));
        n=normalize(mix(n,float3(0,0,sign(p.z)),.62*bevel));
        col=ember*(.4+.56*smoothstep(-.55,.84,p.y));
        col+=float3(.8,.12,.018)*(.24+.7*line(p.z,0,.011,.03));
    }
    float f=fresnel(abs(dot(rd,n)));
    float3 reflection = studio(reflect(rd,n),p);
    return col*(1.-.75*f)+reflection*f;
}

float3 glass(float3 ro, float3 rd, float phase) {
    float spacing=.294+.06*sin(phase-.2);
    float lift=.035+.22*cos(phase+.344);
    float3 weight=1, accumulated=0;
    const float hz=.041;
    float3 inv=1./rd;
    // Intersect the plates from front to back. Pass through every pair
    // of parallel faces, refracting on entry and restoring the ray on exit.
    for(int j=5;j>=-5;--j) {
        if(!j) {
            bool hit;
            float3 disc=filterColor(ro,rd,lift,hit);
            if(hit) return accumulated + weight*disc*float3(1.28,.76,.72);
            continue;
        }
        float3 origin=float3(.009*j,.08*sin(phase+j*.54),j*spacing);
        float3 halfSize=float3(1.33,1.55,hz);
        float3 delta=ro-origin;
        float3 k=-delta*inv;
        float3 extent = abs(inv)*halfSize;
        float3 lo=k-extent, hi=k+extent;
        float tin=max(lo.x,max(lo.y,lo.z)), tout=min(hi.x,min(hi.y,hi.z));
        if(tout<=tin || tin<=0) continue;
        float3 p=ro+tin*rd;
        float3 q=p-origin;
        float3 nearness = halfSize-abs(q);
        float bevel=.0055;
        float3 nn = max(.0,bevel-nearness);
        float3 n = normalize(sign(q)*nn);
        float c=abs(dot(n,rd));
        float3 reflected = reflect(rd,n);
        float3 lit=studio(reflected,p)*.21;
        float f=fresnel(c);
        float distToSide=min(nearness.x,nearness.y);
        bool edge=distToSide<.0001;
        // The bevel, total internal reflection and a second image of
        // the filter are most visible near the two long polished edges.
        if(edge || distToSide<bevel) {
            float3 pigment = paper*(.003+.026*smoothstep(-.5,1.,q.y));
            float side=abs(q.z)/hz;
            float3 field=studio(normalize(float3(q.x,.28+q.y*.54,-q.z*20)),p);
            float rim = line(side,.82,.025,.065);
            float3 contour = pigment + field*(.045+.08*side) + lit*(.10+.46*f) + rim*paper*.79;
            bool hit;
            float3 red=filterColor(p,float3(rd.x,-rd.y,-rd.z),lift,hit);
            if(hit) contour+=red*.61;
            float3 red2=filterColor(p,rd,lift,hit);
            if(hit) contour+=red2*.94;
            if(distToSide>0) contour+=lit*.7;
            return accumulated+weight*contour;
        }
        // Each face makes a weak, offset image of the red filter.
        bool hit;
        float3 image=filterColor(p,reflected,lift,hit);
        if(hit) lit=mix(lit,image,.96);
        float3 inside=refract(rd,n,1./1.5168);
        float tfar=-2.*hz/inside.z;
        float3 exitQ=q+inside*tfar;
        float distance=min(halfSize.x-abs(exitQ.x),halfSize.y-abs(exitQ.y));
        if(distance<.006) {
            float light = line(distance,.001,.001,.003);
            float3 dark = float3(.002,.001,.001)+.021*lit;
            float3 edgeColor=dark+light*paper*1.75;
            bool red;
            float3 reflectedRed=filterColor(p,rd,lift,red);
            if(red) edgeColor+=reflectedRed*.3;
            return accumulated + weight*edgeColor;
        }
        float ff=f*(2.-f);
        lit*=.37;
        accumulated+=weight*lit*ff;
        weight*=exp(-float3(.25,.29,.34)*tfar)*(1.-ff);
        ro=p+inside*tfar;
    }
    float3 w = ro + rd*((-2.-ro.z)/rd.z);
    float shadow=smoothstep(-1.6,1.45,w.x+w.y*.54);
    float3 bg=paper*(.9+.07*shadow);
    // A black card behind the rack shapes the contrast through the plates.
    float flag = smoothstep(.66,1.2,w.x*.62-w.y*.39);
    bg*=mix(1.,.008,flag);
    return accumulated+weight*bg;
}

float3 sampleStudio(float2 uv,float phase) {
    float theta=-.652-.472*cos(phase);
    float tilt=.26+.19*sin(phase-.12);
    float range=7.1+.6*cos(phase+.4);
    float3 f=float3(sin(theta)*cos(tilt),sin(tilt),cos(theta)*cos(tilt));
    float3 right=normalize(cross(float3(0,1,0),f));
    float3 up=cross(f,right);
    float3 target=float3(-.12+.085*sin(phase),.12+.24*cos(phase),0.);
    float3 ray=normalize(-f*5.18+uv.x*right+uv.y*up);
    return glass(target+range*f,ray,phase);
}

kernel void expose(device uchar4* out [[buffer(0)]],
                   constant Params& p [[buffer(1)]],
                   uint2 id [[thread_position_in_grid]]) {
    uint i=id.y*p.width+id.x;
    float3 rgb=0;
    float t=2.*PI/float(p.period);
    const float N=float(p.samples);
    for (uint sy=0;sy<p.samples;++sy)
        for (uint sx=0;sx<p.samples;++sx) {
            float2 s=(float2(sx,sy)+.5)/N;
            float2 uv=(2.*(float2(id)+s)-float2(p.width,p.height))/float(p.height);
            float shutter = fract(s.x+s.y*.61)-.5;
            rgb+=sampleStudio(uv*float2(1,-1),t*(float(p.frame)+.46*shutter));
        }
    rgb/=(N*N);
    rgb=pow(clamp(rgb,0.,1.),float3(.454545));
    float grain=(hash(i*73u+p.frame*571u)+hash(i+28831u)-1.)*.028;
    out[i]=uchar4(uchar3(saturate(rgb+grain)*255.+.5),255);
}
