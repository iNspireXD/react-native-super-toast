#import "SuperToastGlyphView.h"

/** Each path is a flattened list of x/y pairs. A single pair draws a dot. */
static NSDictionary<NSString *, NSArray<NSArray<NSNumber *> *> *> *SuperToastGlyphPaths(void)
{
  static NSDictionary *paths;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    paths = @{
      @"success" : @[ @[ @9, @12, @11, @14, @15, @10 ] ],
      @"error" : @[ @[ @15, @9, @9, @15 ], @[ @9, @9, @15, @15 ] ],
      @"warning" : @[
        @[
          @12, @2.6, @13.73, @4, @21.73, @18, @22.36, @20.25, @20, @21,
          @4, @21, @1.64, @20.25, @2.27, @18, @10.27, @4, @12, @2.6
        ],
        @[ @12, @9, @12, @13 ],
        @[ @12, @17 ],
      ],
      @"info" : @[ @[ @12, @16, @12, @12 ], @[ @12, @8 ] ],
      @"close" : @[ @[ @18, @6, @6, @18 ], @[ @6, @6, @18, @18 ] ],
    };
  });
  return paths;
}

@implementation SuperToastGlyphView {
  NSString *_glyph;
  CAShapeLayer *_outline;
  CAShapeLayer *_mark;
}

+ (BOOL)hasGlyph:(NSString *)glyph
{
  return SuperToastGlyphPaths()[glyph] != nil;
}

- (instancetype)initWithGlyph:(NSString *)glyph color:(UIColor *)color
{
  if (self = [super initWithFrame:CGRectZero]) {
    _glyph = [glyph copy];
    _outline = [CAShapeLayer layer];
    _mark = [CAShapeLayer layer];
    for (CAShapeLayer *layer in @[ _outline, _mark ]) {
      layer.fillColor = nil;
      layer.strokeColor = color.CGColor;
      layer.lineCap = kCALineCapRound;
      layer.lineJoin = kCALineJoinRound;
      [self.layer addSublayer:layer];
    }
    self.userInteractionEnabled = NO;
  }
  return self;
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (!self.window || self.entranceDuration <= 0) {
    return;
  }
  NSTimeInterval duration = self.entranceDuration;
  self.entranceDuration = 0;
  if (UIAccessibilityIsReduceMotionEnabled()) {
    return;
  }

  // Trace the silhouette during entry, then accent the mark as it appears.
  // Keep the timeline in sync with ToastGlyphView.kt.
  CAKeyframeAnimation *pop = [CAKeyframeAnimation animationWithKeyPath:@"transform.scale"];
  pop.values = @[ @0.75, @1, @1.22, @0.96, @1 ];
  pop.keyTimes = @[ @0, @0.45, @0.7, @0.88, @1 ];
  CAMediaTimingFunction *ease = [CAMediaTimingFunction functionWithName:kCAMediaTimingFunctionEaseInEaseOut];
  pop.timingFunctions = @[ ease, ease, ease, ease ];
  pop.duration = duration;
  [self.layer addAnimation:pop forKey:@"pop"];

  CAKeyframeAnimation *outline = [CAKeyframeAnimation animationWithKeyPath:@"strokeEnd"];
  outline.values = @[ @0, @0, @1, @1 ];
  outline.keyTimes = @[ @0, @0.12, @0.62, @1 ];
  outline.duration = pop.duration;
  [_outline addAnimation:outline forKey:@"trace"];

  CAKeyframeAnimation *mark = [CAKeyframeAnimation animationWithKeyPath:@"strokeEnd"];
  mark.values = @[ @0, @0, @1 ];
  mark.keyTimes = @[ @0, @0.5, @1 ];
  mark.duration = pop.duration;
  [_mark addAnimation:mark forKey:@"draw"];
}

- (void)layoutSubviews
{
  [super layoutSubviews];

  CGRect bounds = self.bounds;
  CGFloat scale = MIN(bounds.size.width, bounds.size.height) / 24;
  UIBezierPath *outline = [UIBezierPath bezierPath];
  UIBezierPath *mark = [UIBezierPath bezierPath];

  if (![_glyph isEqualToString:@"warning"] && ![_glyph isEqualToString:@"close"]) {
    [outline addArcWithCenter:CGPointMake(12, 12)
                       radius:10
                   startAngle:-M_PI_2
                     endAngle:3 * M_PI_2
                    clockwise:YES];
  }

  NSArray *strokes = SuperToastGlyphPaths()[_glyph];
  for (NSArray<NSNumber *> *points in strokes) {
    BOOL isOutline = [_glyph isEqualToString:@"warning"] && points == strokes.firstObject;
    UIBezierPath *path = isOutline ? outline : mark;
    CGPoint start = CGPointMake(points[0].doubleValue, points[1].doubleValue);
    [path moveToPoint:start];
    if (points.count == 2) {
      // A zero-length segment with a round cap renders as a dot.
      [path addLineToPoint:CGPointMake(start.x + 0.01, start.y)];
      continue;
    }
    for (NSUInteger index = 2; index + 1 < points.count; index += 2) {
      [path addLineToPoint:CGPointMake(points[index].doubleValue, points[index + 1].doubleValue)];
    }
  }

  CGFloat offsetX = (bounds.size.width - 24 * scale) / 2;
  CGFloat offsetY = (bounds.size.height - 24 * scale) / 2;
  CGAffineTransform transform = CGAffineTransformMake(scale, 0, 0, scale, offsetX, offsetY);
  [outline applyTransform:transform];
  [mark applyTransform:transform];

  for (CAShapeLayer *layer in @[ _outline, _mark ]) {
    layer.frame = bounds;
    layer.lineWidth = 2 * scale;
  }
  _outline.path = outline.CGPath;
  _mark.path = mark.CGPath;
}

@end
