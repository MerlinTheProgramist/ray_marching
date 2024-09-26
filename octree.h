#include <array>

struct OctNode
{
    std::array<OctNode,8>* children;
};

template<typename T>
class VoxelOctree
{
  struct Point{
    int x,y,z;
    Point():x(-1),y(-1),z(-1){}
    Point(int x,int y, int z):x(x),y(y),z(z){}
  };

  private:
    std::array<VoxelOctree,8>* children;
    const VoxelOctree& parent;
    T value; 

    Point bottomLeftBack;
    unsigned int size;

    bool inBounds(int x, int y, int z);
    
  public:
    VoxelOctree(T val):value(val){};

    void addVoxel(int x, int y, int z, T item);
    void removeVoxel(int x, int y, int z);

};
