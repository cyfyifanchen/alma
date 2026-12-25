// Original studio sequence. Writes tightly packed RGBA8 for FFmpeg.
// clang++ -O3 -fobjc-arc -framework Foundation -framework Metal render.mm -o render
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#include <algorithm>
#include <cstdio>
#include <cstdlib>

struct Params {
    unsigned width, height, frame, period;
    unsigned samples;
};

static void require(bool ok, NSString *message) {
    if (!ok) {
        fprintf(stderr, "%s\n", message.UTF8String);
        exit(1);
    }
}

int main(int argc, char **argv) {
    @autoreleasepool {
        if (argc != 8) {
            fprintf(stderr, "render shader.metal width height start frames period subsamples\n");
            return 2;
        }
        Params p = {(unsigned)atoi(argv[2]), (unsigned)atoi(argv[3]), (unsigned)atoi(argv[4]),
                    (unsigned)atoi(argv[6]), (unsigned)atoi(argv[7])};
        unsigned count = (unsigned)atoi(argv[5]);
        require(p.width > 0 && p.height > 0 && p.width <= 8192 && p.height <= 8192 && p.period > 0 &&
                    p.samples >= 1 && p.samples <= 8 && count > 0 && count <= 5000, @"Invalid size or sampling.");
        id<MTLDevice> device = MTLCreateSystemDefaultDevice();
        require(device != nil, @"Metal GPU not available");
        NSError *err = nil;
        NSString *source = [NSString stringWithContentsOfFile:[NSString stringWithUTF8String:argv[1]]
                                                    encoding:NSUTF8StringEncoding error:&err];
        require(source != nil, err.localizedDescription);
        id<MTLLibrary> lib = [device newLibraryWithSource:source options:nil error:&err];
        require(lib != nil, err.localizedDescription);
        id<MTLFunction> fn = [lib newFunctionWithName:@"expose"];
        require(fn != nil, @"Shader does not contain expose()");
        id<MTLComputePipelineState> pipeline = [device newComputePipelineStateWithFunction:fn error:&err];
        require(pipeline != nil, err.localizedDescription);
        id<MTLCommandQueue> queue = [device newCommandQueue];
        const size_t bytes = size_t(p.width) * p.height * 4;
        id<MTLBuffer> image = [device newBufferWithLength:bytes options:MTLResourceStorageModeShared];
        require(image != nil, @"Could not allocate frame buffer.");
        for (unsigned i=0; i<count; ++i, ++p.frame) {
            @autoreleasepool {
                id<MTLCommandBuffer> b = [queue commandBuffer];
                id<MTLComputeCommandEncoder> enc = [b computeCommandEncoder];
                [enc setComputePipelineState:pipeline];
                [enc setBuffer:image offset:0 atIndex:0];
                [enc setBytes:&p length:sizeof(p) atIndex:1];
                [enc dispatchThreads:MTLSizeMake(p.width,p.height,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
                [enc endEncoding];
                [b commit];
                [b waitUntilCompleted];
                require(b.status == MTLCommandBufferStatusCompleted, b.error.localizedDescription);
                if (fwrite(image.contents,1,bytes,stdout)!=bytes) return 3;
                if ((i+1)%24 == 0) fprintf(stderr, "Printed %u / %u\n", i+1, count);
            }
        }
    }
    return 0;
}
