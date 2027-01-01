// Diffuse light transport for a static study. Embree 4, C++17, OpenMP.
// Inputs in house-local metres, outputs two RGB irradiance/pi maps.
// Each pass gathers the previous pass's outgoing radiance at ray hits.
#include <embree4/rtcore.h>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>
#include <cstdint>
#include <omp.h>
using namespace std;

struct V {
  float x,y,z;
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(float f)const{return {x*f,y*f,z*f};}
  V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
  float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
  V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
  V unit()const{return *this*(1.f/sqrtf(max(1.e-18f,dot(*this))));}
};
struct Light {
  V day,lamp;
  Light operator+(Light b)const{return {day+b.day,lamp+b.lamp};}
  Light operator*(float f)const{return {day*f,lamp*f};}
  Light tint(V c)const{return {day*c,lamp*c};}
};
struct Lamp { V p,d; float w,h,lm,k,globe; };
struct Patch { float x,y,w,h; V p,a,b,n; };
struct Vertex { V p; float u,v; };
struct Tri { Vertex a,b,c; V color; };
struct Sample { V p,n; };
struct Header { float width,rows,height,hi,lo,ntri,npatch,npoint,nlamp; V sun,sunRGB; } h;
static_assert(sizeof(Tri)==72 && sizeof(Patch)==64);
int W,R,N;
RTCScene scene;
vector<Tri> faces;
vector<Lamp> lamps;
vector<Sample> samples;
vector<Light> direct,prevLight,nextLight;
constexpr float pi=3.14159265f;
struct RNG {
  uint32_t s;
  float rand(){s^=s<<13;s^=s>>17;s^=s<<5;return float(s>>8)*5.96046448e-8f;}
};
RTCRay ray(V p,V d,float t) {
  return {p.x,p.y,p.z,.00018f,d.x,d.y,d.z,0,t,~0u,0,0};
}
bool visible(V p,V d,float t=60) {
  auto r=ray(p,d,t);
  rtcOccluded1(scene,&r);
  return r.tfar>0;
}
Light trace(V p,V d) {
  RTCRayHit r{};
  r.ray=ray(p,d,60);
  r.hit.geomID=RTC_INVALID_GEOMETRY_ID;
  rtcIntersect1(scene,&r);
  if(r.hit.geomID==RTC_INVALID_GEOMETRY_ID) {
    // Open sky, distant foliage/horizon and sunlit ground beyond the glazing.
    V sky=d.y<0 ? V{1.30,1.39,1.06} : V{1.84,2.18,2.78}*(.85f+.65f*d.y);
    return {sky,{}};
  }
  auto &f=faces[r.hit.primID];
  float b=r.hit.u,c=r.hit.v,a=1-b-c;
  Light out;
  if(f.a.u<0) {
    auto point=[](Vertex v){return prevLight[(R+int(v.v))*W-1-int(v.u)];};
    out=point(f.a)*a+point(f.b)*b+point(f.c)*c;
  } else {
    int u=int(f.a.u*a+f.b.u*b+f.c.u*c+.5f);
    int v=int(f.a.v*a+f.b.v*b+f.c.v*c+.5f);
    out=prevLight[v*W+u];
  }
  return out.tint(f.color);
}
Light sources(Sample s,RNG &rng,int quality) {
  Light result{};
  float cosine=s.n.dot(h.sun);
  if(cosine>0 && visible(s.p,h.sun)) result.day=h.sunRGB*cosine;
  for(auto &l:lamps) {
    V v=l.p-s.p;
    float area=max(l.w,l.h);
    if(v.dot(s.n)<-area || (!l.globe && v.dot(l.d)>area)) continue;
    // Stratify each diffuse area emitter along its longest axis.
    float falloff=0;
    int count=max(1,int(quality*min(1.f,(.3f+area)/sqrtf(.02f+v.dot(v)))));
    for(int k=0;k<count;k++){
      float x=(k+rng.rand())/count-.5f,z=rng.rand()-.5f;
      if(l.h>l.w) swap(x,z);
      V delta=v+V{x*l.w,l.globe?(rng.rand()-.5f)*l.w:0,z*l.h};
      float r=sqrtf(delta.dot(delta));
      if(r<.002f)continue;
      V d=delta*(1.f/r);
      float e=max(0.f,d.dot(s.n))*(l.globe?.25f:max(0.f,-d.dot(l.d)));
      if(e>0 && visible(s.p,d,r-.001f))falloff+=e/max(r*r,.03f);
    }
    float temp=clamp((l.k-2600.f)/900,0.f,1.f);
    result.lamp=result.lamp+V{1.24f,.77f+.16f*temp,.43f+.22f*temp}*(l.lm*falloff/(100*pi*pi*count));
  }
  return result;
}
template<class T> void readItems(FILE* f,T* p,size_t n) {
  if(fread(p,sizeof(T),n,f)!=n){perror("geometry");exit(1);}
}
int main(int argc,char** argv){
  if(argc!=4){fprintf(stderr,"bake geometry.bin lighting.raw rays\n");return 1;}
  double start=omp_get_wtime();
  int quality=atoi(argv[3]);
  FILE* in=fopen(argv[1],"rb");
  if(!in || quality<8)return 1;
  readItems(in,&h,1);
  W=h.width; R=h.rows; N=W*int(h.height);
  lamps.resize(h.nlamp);readItems(in,lamps.data(),lamps.size());
  vector<Patch> patches(h.npatch);readItems(in,patches.data(),patches.size());
  samples.resize(N);readItems(in,samples.data()+W*R,h.npoint);
  faces.resize(h.ntri);readItems(in,faces.data(),faces.size());fclose(in);
  for(auto &q:patches){
    for(int y=0;y<q.h;y++)for(int x=0;x<q.w;x++){
      // Half-texel UV centres and a small physical inset at face boundaries.
      float u=(x+.09f)/(q.w-.82f),v=(y+.09f)/(q.h-.82f);
      samples[(int(q.y)+y)*W+int(q.x)+x]={q.p+q.a*u+q.b*v,q.n};
    }
  }
  RTCDevice device=rtcNewDevice(nullptr);
  scene=rtcNewScene(device);
  auto geom=rtcNewGeometry(device,RTC_GEOMETRY_TYPE_TRIANGLE);
  auto* pos=(V*)rtcSetNewGeometryBuffer(geom,RTC_BUFFER_TYPE_VERTEX,0,RTC_FORMAT_FLOAT3,12,faces.size()*3);
  auto* ix=(unsigned*)rtcSetNewGeometryBuffer(geom,RTC_BUFFER_TYPE_INDEX,0,RTC_FORMAT_UINT3,12,faces.size());
  for(unsigned i=0;i<faces.size();i++){
    pos[3*i]=faces[i].a.p;pos[3*i+1]=faces[i].b.p;pos[3*i+2]=faces[i].c.p;
    for(int j=0;j<3;j++)ix[3*i+j]=3*i+j;
  }
  rtcCommitGeometry(geom);rtcAttachGeometry(scene,geom);rtcReleaseGeometry(geom);rtcCommitScene(scene);
  if(rtcGetDeviceError(device)!=RTC_ERROR_NONE)return 2;
  direct.resize(N);nextLight.resize(N);
  #pragma omp parallel for schedule(dynamic,256)
  for(int i=0;i<N;i++){
    auto &s=samples[i];
    if(s.n.dot(s.n)<.1f) continue;
    s.p=s.p+s.n*.00045f;
    RNG rng{uint32_t(i+1)*2654435761u};
    direct[i]=sources(s,rng,clamp(quality/6,4,48));
  }
  prevLight=direct;
  fprintf(stderr,"Direct %.2fs\n",omp_get_wtime()-start);
  // Cosine-weighted Fibonacci hemisphere. Rotate independently per receiver.
  for(int rays:{max(8,quality/10),max(8,quality/6),max(8,quality/3),quality}){
    vector<V> hemi(rays);
    for(int k=0;k<rays;k++){
      float r=(k+.5f)/rays,theta=k*2.39996323f;
      hemi[k]={sqrtf(r)*cosf(theta),sqrtf(r)*sinf(theta),sqrtf(1-r)};
    }
    #pragma omp parallel for schedule(dynamic,64)
    for(int i=0;i<N;i++){
      auto [p,n]=samples[i];
      if(n.dot(n)<.1f)continue;
      V a=n.cross(abs(n.y)>.8f?V{1,0,0}:V{0,1,0}).unit(),b=n.cross(a);
      RNG rng{uint32_t(i+1)*2654435761u+uint32_t(rays)};
      float t=rng.rand()*2*pi;
      a=a*cosf(t)+b*sinf(t);b=n.cross(a);
      Light sum{};
      for(auto v:hemi)sum=sum+trace(p,a*v.x+b*v.y+n*v.z);
      nextLight[i]=direct[i]+sum*(1.f/rays);
    }
    swap(prevLight,nextLight);
    fprintf(stderr,"%d rays %.2fs\n",rays,omp_get_wtime()-start);
  }
  // Direct sun is shadow-mapped at display resolution, never counted twice.
  for(int i=0;i<N;i++)prevLight[i].day=prevLight[i].day-direct[i].day;
  FILE* out=fopen(argv[2],"wb");
  if(!out)return 1;
  fwrite(&h,sizeof(h),1,out);fwrite(patches.data(),sizeof(Patch),patches.size(),out);
  fwrite(prevLight.data(),sizeof(Light),N,out);fclose(out);
  rtcReleaseScene(scene);rtcReleaseDevice(device);
}
