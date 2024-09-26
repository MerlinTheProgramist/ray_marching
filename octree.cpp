#include "octree.h"
#include "voxel.h"

#include <iostream>
#include <cstdint>

template<> inline bool VoxelOctree<Voxel>::inBounds(int x, int y, int z)
{
  return x<bottomLeftBack.x || x>bottomLeftBack.x+size ||
     y<bottomLeftBack.y || y>bottomLeftBack.y+size ||
     z<bottomLeftBack.z || z>bottomLeftBack.z+size;
}

template<> void VoxelOctree<Voxel>::addVoxel(int x, int y, int z, Voxel item)
{
  if(inBounds(x,y,z))
  {
    std::cerr << "position not in boundary" << std::endl;
    return;
  }

  int halfSize = size >> 1;
  
  int midx = bottomLeftBack.x + halfSize;
  int midy = bottomLeftBack.y + halfSize;
  int midz = bottomLeftBack.z + halfSize;

  
}

template<> void VoxelOctree<Voxel>::removeVoxel(int x, int y, int z)
{
  if(inBounds(x,y,z))
  {
    std::cerr << "position not in boundary" << std::endl;
    return;
  }

  
}