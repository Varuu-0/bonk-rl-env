// ==UserScript==
// @name         Bonk.io In-Browser Drift Overlay (0ms Local Engine)
// @namespace    bonk-rl-env
// @version      1.0.0
// @description  Runs the bundled bonk-native-core physics engine directly inside bonk.io for 0ms same-frame overlay comparison (no local server needed).
// @match        https://bonk.io/gameframe-release.html
// @match        https://bonk.io/*
// @run-at       document-start
// @grant        unsafeWindow
// ==/UserScript==
"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // src/vendor/box2d.ts
  function createBox2D(SafeTrig) {
    var Box2D = {};
    (function(a2j, undefined2) {
      function emptyFn() {
      }
      ;
      a2j.inherit = function(cls, base) {
        var tmpCtr = cls;
        emptyFn.prototype = base.prototype;
        cls.prototype = new emptyFn();
        cls.prototype.constructor = tmpCtr;
      };
      a2j.generateCallback = function generateCallback(context, cb) {
        return function() {
          cb.apply(context, arguments);
        };
      };
      a2j.NVector = function NVector(length) {
        if (length === undefined2) length = 0;
        var tmp = new Array(length || 0);
        for (var i2 = 0; i2 < length; ++i2)
          tmp[i2] = 0;
        return tmp;
      };
      a2j.is = function is(o1, o2) {
        if (o1 === null) return false;
        if (o2 instanceof Function && o1 instanceof o2) return true;
        if (o1.constructor.__implements != undefined2 && o1.constructor.__implements[o2]) return true;
        return false;
      };
      a2j.parseUInt = function(v) {
        return Math.abs(parseInt(v));
      };
    })(Box2D);
    var Vector = Array;
    var Vector_a2j_Number = Box2D.NVector;
    if (typeof Box2D === "undefined") Box2D = {};
    if (typeof Box2D.Collision === "undefined") Box2D.Collision = {};
    if (typeof Box2D.Collision.Shapes === "undefined") Box2D.Collision.Shapes = {};
    if (typeof Box2D.Common === "undefined") Box2D.Common = {};
    if (typeof Box2D.Common.Math === "undefined") Box2D.Common.Math = {};
    if (typeof Box2D.Dynamics === "undefined") Box2D.Dynamics = {};
    if (typeof Box2D.Dynamics.Contacts === "undefined") Box2D.Dynamics.Contacts = {};
    if (typeof Box2D.Dynamics.Controllers === "undefined") Box2D.Dynamics.Controllers = {};
    if (typeof Box2D.Dynamics.Joints === "undefined") Box2D.Dynamics.Joints = {};
    (function() {
      Box2D.Collision.IBroadPhase = "Box2D.Collision.IBroadPhase";
      function b2AABB() {
        b2AABB.b2AABB.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2AABB = b2AABB;
      function b2Bound() {
        b2Bound.b2Bound.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2Bound = b2Bound;
      function b2BoundValues() {
        b2BoundValues.b2BoundValues.apply(this, arguments);
        if (this.constructor === b2BoundValues) this.b2BoundValues.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2BoundValues = b2BoundValues;
      function b2Collision() {
        b2Collision.b2Collision.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2Collision = b2Collision;
      function b2ContactID() {
        b2ContactID.b2ContactID.apply(this, arguments);
        if (this.constructor === b2ContactID) this.b2ContactID.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2ContactID = b2ContactID;
      function b2ContactPoint() {
        b2ContactPoint.b2ContactPoint.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2ContactPoint = b2ContactPoint;
      function b2Distance() {
        b2Distance.b2Distance.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2Distance = b2Distance;
      function b2DistanceInput() {
        b2DistanceInput.b2DistanceInput.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2DistanceInput = b2DistanceInput;
      function b2DistanceOutput() {
        b2DistanceOutput.b2DistanceOutput.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2DistanceOutput = b2DistanceOutput;
      function b2DistanceProxy() {
        b2DistanceProxy.b2DistanceProxy.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2DistanceProxy = b2DistanceProxy;
      function b2DynamicTree() {
        b2DynamicTree.b2DynamicTree.apply(this, arguments);
        if (this.constructor === b2DynamicTree) this.b2DynamicTree.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2DynamicTree = b2DynamicTree;
      function b2DynamicTreeBroadPhase() {
        b2DynamicTreeBroadPhase.b2DynamicTreeBroadPhase.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2DynamicTreeBroadPhase = b2DynamicTreeBroadPhase;
      function b2DynamicTreeNode() {
        b2DynamicTreeNode.b2DynamicTreeNode.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2DynamicTreeNode = b2DynamicTreeNode;
      function b2DynamicTreePair() {
        b2DynamicTreePair.b2DynamicTreePair.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2DynamicTreePair = b2DynamicTreePair;
      function b2Manifold() {
        b2Manifold.b2Manifold.apply(this, arguments);
        if (this.constructor === b2Manifold) this.b2Manifold.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2Manifold = b2Manifold;
      function b2ManifoldPoint() {
        b2ManifoldPoint.b2ManifoldPoint.apply(this, arguments);
        if (this.constructor === b2ManifoldPoint) this.b2ManifoldPoint.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2ManifoldPoint = b2ManifoldPoint;
      function b2Point() {
        b2Point.b2Point.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2Point = b2Point;
      function b2RayCastInput() {
        b2RayCastInput.b2RayCastInput.apply(this, arguments);
        if (this.constructor === b2RayCastInput) this.b2RayCastInput.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2RayCastInput = b2RayCastInput;
      function b2RayCastOutput() {
        b2RayCastOutput.b2RayCastOutput.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2RayCastOutput = b2RayCastOutput;
      function b2Segment() {
        b2Segment.b2Segment.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2Segment = b2Segment;
      function b2SeparationFunction() {
        b2SeparationFunction.b2SeparationFunction.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2SeparationFunction = b2SeparationFunction;
      function b2Simplex() {
        b2Simplex.b2Simplex.apply(this, arguments);
        if (this.constructor === b2Simplex) this.b2Simplex.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2Simplex = b2Simplex;
      function b2SimplexCache() {
        b2SimplexCache.b2SimplexCache.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2SimplexCache = b2SimplexCache;
      function b2SimplexVertex() {
        b2SimplexVertex.b2SimplexVertex.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2SimplexVertex = b2SimplexVertex;
      function b2TimeOfImpact() {
        b2TimeOfImpact.b2TimeOfImpact.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2TimeOfImpact = b2TimeOfImpact;
      function b2TOIInput() {
        b2TOIInput.b2TOIInput.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2TOIInput = b2TOIInput;
      function b2WorldManifold() {
        b2WorldManifold.b2WorldManifold.apply(this, arguments);
        if (this.constructor === b2WorldManifold) this.b2WorldManifold.apply(this, arguments);
      }
      ;
      Box2D.Collision.b2WorldManifold = b2WorldManifold;
      function ClipVertex() {
        ClipVertex.ClipVertex.apply(this, arguments);
      }
      ;
      Box2D.Collision.ClipVertex = ClipVertex;
      function Features() {
        Features.Features.apply(this, arguments);
      }
      ;
      Box2D.Collision.Features = Features;
      function b2CircleShape() {
        b2CircleShape.b2CircleShape.apply(this, arguments);
        if (this.constructor === b2CircleShape) this.b2CircleShape.apply(this, arguments);
      }
      ;
      Box2D.Collision.Shapes.b2CircleShape = b2CircleShape;
      function b2EdgeChainDef() {
        b2EdgeChainDef.b2EdgeChainDef.apply(this, arguments);
        if (this.constructor === b2EdgeChainDef) this.b2EdgeChainDef.apply(this, arguments);
      }
      ;
      Box2D.Collision.Shapes.b2EdgeChainDef = b2EdgeChainDef;
      function b2EdgeShape() {
        b2EdgeShape.b2EdgeShape.apply(this, arguments);
        if (this.constructor === b2EdgeShape) this.b2EdgeShape.apply(this, arguments);
      }
      ;
      Box2D.Collision.Shapes.b2EdgeShape = b2EdgeShape;
      function b2MassData() {
        b2MassData.b2MassData.apply(this, arguments);
      }
      ;
      Box2D.Collision.Shapes.b2MassData = b2MassData;
      function b2PolygonShape() {
        b2PolygonShape.b2PolygonShape.apply(this, arguments);
        if (this.constructor === b2PolygonShape) this.b2PolygonShape.apply(this, arguments);
      }
      ;
      Box2D.Collision.Shapes.b2PolygonShape = b2PolygonShape;
      function b2Shape() {
        b2Shape.b2Shape.apply(this, arguments);
        if (this.constructor === b2Shape) this.b2Shape.apply(this, arguments);
      }
      ;
      Box2D.Collision.Shapes.b2Shape = b2Shape;
      Box2D.Common.b2internal = "Box2D.Common.b2internal";
      function b2Color() {
        b2Color.b2Color.apply(this, arguments);
        if (this.constructor === b2Color) this.b2Color.apply(this, arguments);
      }
      ;
      Box2D.Common.b2Color = b2Color;
      function b2Settings() {
        b2Settings.b2Settings.apply(this, arguments);
      }
      ;
      Box2D.Common.b2Settings = b2Settings;
      function b2Mat22() {
        b2Mat22.b2Mat22.apply(this, arguments);
        if (this.constructor === b2Mat22) this.b2Mat22.apply(this, arguments);
      }
      ;
      Box2D.Common.Math.b2Mat22 = b2Mat22;
      function b2Mat33() {
        b2Mat33.b2Mat33.apply(this, arguments);
        if (this.constructor === b2Mat33) this.b2Mat33.apply(this, arguments);
      }
      ;
      Box2D.Common.Math.b2Mat33 = b2Mat33;
      function b2Math() {
        b2Math.b2Math.apply(this, arguments);
      }
      ;
      Box2D.Common.Math.b2Math = b2Math;
      function b2Sweep() {
        b2Sweep.b2Sweep.apply(this, arguments);
      }
      ;
      Box2D.Common.Math.b2Sweep = b2Sweep;
      function b2Transform() {
        b2Transform.b2Transform.apply(this, arguments);
        if (this.constructor === b2Transform) this.b2Transform.apply(this, arguments);
      }
      ;
      Box2D.Common.Math.b2Transform = b2Transform;
      function b2Vec2() {
        b2Vec2.b2Vec2.apply(this, arguments);
        if (this.constructor === b2Vec2) this.b2Vec2.apply(this, arguments);
      }
      ;
      Box2D.Common.Math.b2Vec2 = b2Vec2;
      function b2Vec3() {
        b2Vec3.b2Vec3.apply(this, arguments);
        if (this.constructor === b2Vec3) this.b2Vec3.apply(this, arguments);
      }
      ;
      Box2D.Common.Math.b2Vec3 = b2Vec3;
      function b2Body() {
        b2Body.b2Body.apply(this, arguments);
        if (this.constructor === b2Body) this.b2Body.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2Body = b2Body;
      function b2BodyDef() {
        b2BodyDef.b2BodyDef.apply(this, arguments);
        if (this.constructor === b2BodyDef) this.b2BodyDef.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2BodyDef = b2BodyDef;
      function b2ContactFilter() {
        b2ContactFilter.b2ContactFilter.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2ContactFilter = b2ContactFilter;
      function b2ContactImpulse() {
        b2ContactImpulse.b2ContactImpulse.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2ContactImpulse = b2ContactImpulse;
      function b2ContactListener() {
        b2ContactListener.b2ContactListener.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2ContactListener = b2ContactListener;
      function b2ContactManager() {
        b2ContactManager.b2ContactManager.apply(this, arguments);
        if (this.constructor === b2ContactManager) this.b2ContactManager.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2ContactManager = b2ContactManager;
      function b2DebugDraw() {
        b2DebugDraw.b2DebugDraw.apply(this, arguments);
        if (this.constructor === b2DebugDraw) this.b2DebugDraw.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2DebugDraw = b2DebugDraw;
      function b2DestructionListener() {
        b2DestructionListener.b2DestructionListener.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2DestructionListener = b2DestructionListener;
      function b2FilterData() {
        b2FilterData.b2FilterData.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2FilterData = b2FilterData;
      function b2Fixture() {
        b2Fixture.b2Fixture.apply(this, arguments);
        if (this.constructor === b2Fixture) this.b2Fixture.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2Fixture = b2Fixture;
      function b2FixtureDef() {
        b2FixtureDef.b2FixtureDef.apply(this, arguments);
        if (this.constructor === b2FixtureDef) this.b2FixtureDef.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2FixtureDef = b2FixtureDef;
      function b2Island() {
        b2Island.b2Island.apply(this, arguments);
        if (this.constructor === b2Island) this.b2Island.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2Island = b2Island;
      function b2TimeStep() {
        b2TimeStep.b2TimeStep.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2TimeStep = b2TimeStep;
      function b2World() {
        b2World.b2World.apply(this, arguments);
        if (this.constructor === b2World) this.b2World.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.b2World = b2World;
      function b2CircleContact() {
        b2CircleContact.b2CircleContact.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2CircleContact = b2CircleContact;
      function b2Contact() {
        b2Contact.b2Contact.apply(this, arguments);
        if (this.constructor === b2Contact) this.b2Contact.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2Contact = b2Contact;
      function b2ContactConstraint() {
        b2ContactConstraint.b2ContactConstraint.apply(this, arguments);
        if (this.constructor === b2ContactConstraint) this.b2ContactConstraint.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2ContactConstraint = b2ContactConstraint;
      function b2ContactConstraintPoint() {
        b2ContactConstraintPoint.b2ContactConstraintPoint.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2ContactConstraintPoint = b2ContactConstraintPoint;
      function b2ContactEdge() {
        b2ContactEdge.b2ContactEdge.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2ContactEdge = b2ContactEdge;
      function b2ContactFactory() {
        b2ContactFactory.b2ContactFactory.apply(this, arguments);
        if (this.constructor === b2ContactFactory) this.b2ContactFactory.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2ContactFactory = b2ContactFactory;
      function b2ContactRegister() {
        b2ContactRegister.b2ContactRegister.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2ContactRegister = b2ContactRegister;
      function b2ContactResult() {
        b2ContactResult.b2ContactResult.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2ContactResult = b2ContactResult;
      function b2ContactSolver() {
        b2ContactSolver.b2ContactSolver.apply(this, arguments);
        if (this.constructor === b2ContactSolver) this.b2ContactSolver.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2ContactSolver = b2ContactSolver;
      function b2EdgeAndCircleContact() {
        b2EdgeAndCircleContact.b2EdgeAndCircleContact.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2EdgeAndCircleContact = b2EdgeAndCircleContact;
      function b2NullContact() {
        b2NullContact.b2NullContact.apply(this, arguments);
        if (this.constructor === b2NullContact) this.b2NullContact.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2NullContact = b2NullContact;
      function b2PolyAndCircleContact() {
        b2PolyAndCircleContact.b2PolyAndCircleContact.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2PolyAndCircleContact = b2PolyAndCircleContact;
      function b2PolyAndEdgeContact() {
        b2PolyAndEdgeContact.b2PolyAndEdgeContact.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2PolyAndEdgeContact = b2PolyAndEdgeContact;
      function b2PolygonContact() {
        b2PolygonContact.b2PolygonContact.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2PolygonContact = b2PolygonContact;
      function b2PositionSolverManifold() {
        b2PositionSolverManifold.b2PositionSolverManifold.apply(this, arguments);
        if (this.constructor === b2PositionSolverManifold) this.b2PositionSolverManifold.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Contacts.b2PositionSolverManifold = b2PositionSolverManifold;
      function b2BuoyancyController() {
        b2BuoyancyController.b2BuoyancyController.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Controllers.b2BuoyancyController = b2BuoyancyController;
      function b2ConstantAccelController() {
        b2ConstantAccelController.b2ConstantAccelController.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Controllers.b2ConstantAccelController = b2ConstantAccelController;
      function b2ConstantForceController() {
        b2ConstantForceController.b2ConstantForceController.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Controllers.b2ConstantForceController = b2ConstantForceController;
      function b2Controller() {
        b2Controller.b2Controller.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Controllers.b2Controller = b2Controller;
      function b2ControllerEdge() {
        b2ControllerEdge.b2ControllerEdge.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Controllers.b2ControllerEdge = b2ControllerEdge;
      function b2GravityController() {
        b2GravityController.b2GravityController.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Controllers.b2GravityController = b2GravityController;
      function b2TensorDampingController() {
        b2TensorDampingController.b2TensorDampingController.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Controllers.b2TensorDampingController = b2TensorDampingController;
      function b2DistanceJoint() {
        b2DistanceJoint.b2DistanceJoint.apply(this, arguments);
        if (this.constructor === b2DistanceJoint) this.b2DistanceJoint.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2DistanceJoint = b2DistanceJoint;
      function b2DistanceJointDef() {
        b2DistanceJointDef.b2DistanceJointDef.apply(this, arguments);
        if (this.constructor === b2DistanceJointDef) this.b2DistanceJointDef.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2DistanceJointDef = b2DistanceJointDef;
      function b2FrictionJoint() {
        b2FrictionJoint.b2FrictionJoint.apply(this, arguments);
        if (this.constructor === b2FrictionJoint) this.b2FrictionJoint.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2FrictionJoint = b2FrictionJoint;
      function b2FrictionJointDef() {
        b2FrictionJointDef.b2FrictionJointDef.apply(this, arguments);
        if (this.constructor === b2FrictionJointDef) this.b2FrictionJointDef.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2FrictionJointDef = b2FrictionJointDef;
      function b2GearJoint() {
        b2GearJoint.b2GearJoint.apply(this, arguments);
        if (this.constructor === b2GearJoint) this.b2GearJoint.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2GearJoint = b2GearJoint;
      function b2GearJointDef() {
        b2GearJointDef.b2GearJointDef.apply(this, arguments);
        if (this.constructor === b2GearJointDef) this.b2GearJointDef.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2GearJointDef = b2GearJointDef;
      function b2Jacobian() {
        b2Jacobian.b2Jacobian.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2Jacobian = b2Jacobian;
      function b2Joint() {
        b2Joint.b2Joint.apply(this, arguments);
        if (this.constructor === b2Joint) this.b2Joint.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2Joint = b2Joint;
      function b2JointDef() {
        b2JointDef.b2JointDef.apply(this, arguments);
        if (this.constructor === b2JointDef) this.b2JointDef.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2JointDef = b2JointDef;
      function b2JointEdge() {
        b2JointEdge.b2JointEdge.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2JointEdge = b2JointEdge;
      function b2LineJoint() {
        b2LineJoint.b2LineJoint.apply(this, arguments);
        if (this.constructor === b2LineJoint) this.b2LineJoint.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2LineJoint = b2LineJoint;
      function b2LineJointDef() {
        b2LineJointDef.b2LineJointDef.apply(this, arguments);
        if (this.constructor === b2LineJointDef) this.b2LineJointDef.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2LineJointDef = b2LineJointDef;
      function b2MouseJoint() {
        b2MouseJoint.b2MouseJoint.apply(this, arguments);
        if (this.constructor === b2MouseJoint) this.b2MouseJoint.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2MouseJoint = b2MouseJoint;
      function b2MouseJointDef() {
        b2MouseJointDef.b2MouseJointDef.apply(this, arguments);
        if (this.constructor === b2MouseJointDef) this.b2MouseJointDef.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2MouseJointDef = b2MouseJointDef;
      function b2PrismaticJoint() {
        b2PrismaticJoint.b2PrismaticJoint.apply(this, arguments);
        if (this.constructor === b2PrismaticJoint) this.b2PrismaticJoint.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2PrismaticJoint = b2PrismaticJoint;
      function b2PrismaticJointDef() {
        b2PrismaticJointDef.b2PrismaticJointDef.apply(this, arguments);
        if (this.constructor === b2PrismaticJointDef) this.b2PrismaticJointDef.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2PrismaticJointDef = b2PrismaticJointDef;
      function b2PulleyJoint() {
        b2PulleyJoint.b2PulleyJoint.apply(this, arguments);
        if (this.constructor === b2PulleyJoint) this.b2PulleyJoint.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2PulleyJoint = b2PulleyJoint;
      function b2PulleyJointDef() {
        b2PulleyJointDef.b2PulleyJointDef.apply(this, arguments);
        if (this.constructor === b2PulleyJointDef) this.b2PulleyJointDef.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2PulleyJointDef = b2PulleyJointDef;
      function b2RevoluteJoint() {
        b2RevoluteJoint.b2RevoluteJoint.apply(this, arguments);
        if (this.constructor === b2RevoluteJoint) this.b2RevoluteJoint.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2RevoluteJoint = b2RevoluteJoint;
      function b2RevoluteJointDef() {
        b2RevoluteJointDef.b2RevoluteJointDef.apply(this, arguments);
        if (this.constructor === b2RevoluteJointDef) this.b2RevoluteJointDef.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2RevoluteJointDef = b2RevoluteJointDef;
      function b2WeldJoint() {
        b2WeldJoint.b2WeldJoint.apply(this, arguments);
        if (this.constructor === b2WeldJoint) this.b2WeldJoint.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2WeldJoint = b2WeldJoint;
      function b2WeldJointDef() {
        b2WeldJointDef.b2WeldJointDef.apply(this, arguments);
        if (this.constructor === b2WeldJointDef) this.b2WeldJointDef.apply(this, arguments);
      }
      ;
      Box2D.Dynamics.Joints.b2WeldJointDef = b2WeldJointDef;
    })();
    Box2D.postDefs = [];
    (function() {
      var b2CircleShape = Box2D.Collision.Shapes.b2CircleShape, b2EdgeChainDef = Box2D.Collision.Shapes.b2EdgeChainDef, b2EdgeShape = Box2D.Collision.Shapes.b2EdgeShape, b2MassData = Box2D.Collision.Shapes.b2MassData, b2PolygonShape = Box2D.Collision.Shapes.b2PolygonShape, b2Shape = Box2D.Collision.Shapes.b2Shape, b2Color = Box2D.Common.b2Color, b2internal = Box2D.Common.b2internal, b2Settings = Box2D.Common.b2Settings, b2Mat22 = Box2D.Common.Math.b2Mat22, b2Mat33 = Box2D.Common.Math.b2Mat33, b2Math = Box2D.Common.Math.b2Math, b2Sweep = Box2D.Common.Math.b2Sweep, b2Transform = Box2D.Common.Math.b2Transform, b2Vec2 = Box2D.Common.Math.b2Vec2, b2Vec3 = Box2D.Common.Math.b2Vec3, b2AABB = Box2D.Collision.b2AABB, b2Bound = Box2D.Collision.b2Bound, b2BoundValues = Box2D.Collision.b2BoundValues, b2Collision = Box2D.Collision.b2Collision, b2ContactID = Box2D.Collision.b2ContactID, b2ContactPoint = Box2D.Collision.b2ContactPoint, b2Distance = Box2D.Collision.b2Distance, b2DistanceInput = Box2D.Collision.b2DistanceInput, b2DistanceOutput = Box2D.Collision.b2DistanceOutput, b2DistanceProxy = Box2D.Collision.b2DistanceProxy, b2DynamicTree = Box2D.Collision.b2DynamicTree, b2DynamicTreeBroadPhase = Box2D.Collision.b2DynamicTreeBroadPhase, b2DynamicTreeNode = Box2D.Collision.b2DynamicTreeNode, b2DynamicTreePair = Box2D.Collision.b2DynamicTreePair, b2Manifold = Box2D.Collision.b2Manifold, b2ManifoldPoint = Box2D.Collision.b2ManifoldPoint, b2Point = Box2D.Collision.b2Point, b2RayCastInput = Box2D.Collision.b2RayCastInput, b2RayCastOutput = Box2D.Collision.b2RayCastOutput, b2Segment = Box2D.Collision.b2Segment, b2SeparationFunction = Box2D.Collision.b2SeparationFunction, b2Simplex = Box2D.Collision.b2Simplex, b2SimplexCache = Box2D.Collision.b2SimplexCache, b2SimplexVertex = Box2D.Collision.b2SimplexVertex, b2TimeOfImpact = Box2D.Collision.b2TimeOfImpact, b2TOIInput = Box2D.Collision.b2TOIInput, b2WorldManifold = Box2D.Collision.b2WorldManifold, ClipVertex = Box2D.Collision.ClipVertex, Features = Box2D.Collision.Features, IBroadPhase = Box2D.Collision.IBroadPhase;
      b2AABB.b2AABB = function() {
        this.lowerBound = new b2Vec2();
        this.upperBound = new b2Vec2();
      };
      b2AABB.prototype.IsValid = function() {
        var dX = this.upperBound.x - this.lowerBound.x;
        var dY = this.upperBound.y - this.lowerBound.y;
        var valid = dX >= 0 && dY >= 0;
        valid = valid && this.lowerBound.IsValid() && this.upperBound.IsValid();
        return valid;
      };
      b2AABB.prototype.GetCenter = function() {
        return new b2Vec2((this.lowerBound.x + this.upperBound.x) / 2, (this.lowerBound.y + this.upperBound.y) / 2);
      };
      b2AABB.prototype.GetExtents = function() {
        return new b2Vec2((this.upperBound.x - this.lowerBound.x) / 2, (this.upperBound.y - this.lowerBound.y) / 2);
      };
      b2AABB.prototype.Contains = function(aabb) {
        var result = true;
        result = result && this.lowerBound.x <= aabb.lowerBound.x;
        result = result && this.lowerBound.y <= aabb.lowerBound.y;
        result = result && aabb.upperBound.x <= this.upperBound.x;
        result = result && aabb.upperBound.y <= this.upperBound.y;
        return result;
      };
      b2AABB.prototype.RayCast = function(output, input) {
        var tmin = -Number.MAX_VALUE;
        var tmax = Number.MAX_VALUE;
        var pX = input.p1.x;
        var pY = input.p1.y;
        var dX = input.p2.x - input.p1.x;
        var dY = input.p2.y - input.p1.y;
        var absDX = Math.abs(dX);
        var absDY = Math.abs(dY);
        var normal = output.normal;
        var inv_d = 0;
        var t1 = 0;
        var t2 = 0;
        var t3 = 0;
        var s = 0;
        {
          if (absDX < Number.MIN_VALUE) {
            if (pX < this.lowerBound.x || this.upperBound.x < pX) return false;
          } else {
            inv_d = 1 / dX;
            t1 = (this.lowerBound.x - pX) * inv_d;
            t2 = (this.upperBound.x - pX) * inv_d;
            s = -1;
            if (t1 > t2) {
              t3 = t1;
              t1 = t2;
              t2 = t3;
              s = 1;
            }
            if (t1 > tmin) {
              normal.x = s;
              normal.y = 0;
              tmin = t1;
            }
            tmax = Math.min(tmax, t2);
            if (tmin > tmax) return false;
          }
        }
        {
          if (absDY < Number.MIN_VALUE) {
            if (pY < this.lowerBound.y || this.upperBound.y < pY) return false;
          } else {
            inv_d = 1 / dY;
            t1 = (this.lowerBound.y - pY) * inv_d;
            t2 = (this.upperBound.y - pY) * inv_d;
            s = -1;
            if (t1 > t2) {
              t3 = t1;
              t1 = t2;
              t2 = t3;
              s = 1;
            }
            if (t1 > tmin) {
              normal.y = s;
              normal.x = 0;
              tmin = t1;
            }
            tmax = Math.min(tmax, t2);
            if (tmin > tmax) return false;
          }
        }
        output.fraction = tmin;
        return true;
      };
      b2AABB.prototype.TestOverlap = function(other) {
        var d1X = other.lowerBound.x - this.upperBound.x;
        var d1Y = other.lowerBound.y - this.upperBound.y;
        var d2X = this.lowerBound.x - other.upperBound.x;
        var d2Y = this.lowerBound.y - other.upperBound.y;
        if (d1X > 0 || d1Y > 0) return false;
        if (d2X > 0 || d2Y > 0) return false;
        return true;
      };
      b2AABB.Combine = function(aabb1, aabb2) {
        var aabb = new b2AABB();
        aabb.Combine(aabb1, aabb2);
        return aabb;
      };
      b2AABB.prototype.Combine = function(aabb1, aabb2) {
        this.lowerBound.x = Math.min(aabb1.lowerBound.x, aabb2.lowerBound.x);
        this.lowerBound.y = Math.min(aabb1.lowerBound.y, aabb2.lowerBound.y);
        this.upperBound.x = Math.max(aabb1.upperBound.x, aabb2.upperBound.x);
        this.upperBound.y = Math.max(aabb1.upperBound.y, aabb2.upperBound.y);
      };
      b2Bound.b2Bound = function() {
      };
      b2Bound.prototype.IsLower = function() {
        return (this.value & 1) == 0;
      };
      b2Bound.prototype.IsUpper = function() {
        return (this.value & 1) == 1;
      };
      b2Bound.prototype.Swap = function(b) {
        var tempValue = this.value;
        var tempProxy = this.proxy;
        var tempStabbingCount = this.stabbingCount;
        this.value = b.value;
        this.proxy = b.proxy;
        this.stabbingCount = b.stabbingCount;
        b.value = tempValue;
        b.proxy = tempProxy;
        b.stabbingCount = tempStabbingCount;
      };
      b2BoundValues.b2BoundValues = function() {
      };
      b2BoundValues.prototype.b2BoundValues = function() {
        this.lowerValues = new Vector_a2j_Number();
        this.lowerValues[0] = 0;
        this.lowerValues[1] = 0;
        this.upperValues = new Vector_a2j_Number();
        this.upperValues[0] = 0;
        this.upperValues[1] = 0;
      };
      b2Collision.b2Collision = function() {
      };
      b2Collision.ClipSegmentToLine = function(vOut, vIn, normal, offset) {
        if (offset === void 0) offset = 0;
        var cv;
        var numOut = 0;
        cv = vIn[0];
        var vIn0 = cv.v;
        cv = vIn[1];
        var vIn1 = cv.v;
        var distance0 = normal.x * vIn0.x + normal.y * vIn0.y - offset;
        var distance1 = normal.x * vIn1.x + normal.y * vIn1.y - offset;
        if (distance0 <= 0) vOut[numOut++].Set(vIn[0]);
        if (distance1 <= 0) vOut[numOut++].Set(vIn[1]);
        if (distance0 * distance1 < 0) {
          var interp = distance0 / (distance0 - distance1);
          cv = vOut[numOut];
          var tVec = cv.v;
          tVec.x = vIn0.x + interp * (vIn1.x - vIn0.x);
          tVec.y = vIn0.y + interp * (vIn1.y - vIn0.y);
          cv = vOut[numOut];
          var cv2;
          if (distance0 > 0) {
            cv2 = vIn[0];
            cv.id = cv2.id;
          } else {
            cv2 = vIn[1];
            cv.id = cv2.id;
          }
          ++numOut;
        }
        return numOut;
      };
      b2Collision.EdgeSeparation = function(poly1, xf1, edge1, poly2, xf2) {
        if (edge1 === void 0) edge1 = 0;
        var count1 = parseInt(poly1.m_vertexCount);
        var vertices1 = poly1.m_vertices;
        var normals1 = poly1.m_normals;
        var count2 = parseInt(poly2.m_vertexCount);
        var vertices2 = poly2.m_vertices;
        var tMat;
        var tVec;
        tMat = xf1.R;
        tVec = normals1[edge1];
        var normal1WorldX = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
        var normal1WorldY = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
        tMat = xf2.R;
        var normal1X = tMat.col1.x * normal1WorldX + tMat.col1.y * normal1WorldY;
        var normal1Y = tMat.col2.x * normal1WorldX + tMat.col2.y * normal1WorldY;
        var index = 0;
        var minDot = Number.MAX_VALUE;
        for (var i2 = 0; i2 < count2; ++i2) {
          tVec = vertices2[i2];
          var dot = tVec.x * normal1X + tVec.y * normal1Y;
          if (dot < minDot) {
            minDot = dot;
            index = i2;
          }
        }
        tVec = vertices1[edge1];
        tMat = xf1.R;
        var v1X = xf1.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
        var v1Y = xf1.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
        tVec = vertices2[index];
        tMat = xf2.R;
        var v2X = xf2.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
        var v2Y = xf2.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
        v2X -= v1X;
        v2Y -= v1Y;
        var separation = v2X * normal1WorldX + v2Y * normal1WorldY;
        return separation;
      };
      b2Collision.FindMaxSeparation = function(edgeIndex, poly1, xf1, poly2, xf2) {
        var count1 = parseInt(poly1.m_vertexCount);
        var normals1 = poly1.m_normals;
        var tVec;
        var tMat;
        tMat = xf2.R;
        tVec = poly2.m_centroid;
        var dX = xf2.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
        var dY = xf2.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
        tMat = xf1.R;
        tVec = poly1.m_centroid;
        dX -= xf1.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
        dY -= xf1.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
        var dLocal1X = dX * xf1.R.col1.x + dY * xf1.R.col1.y;
        var dLocal1Y = dX * xf1.R.col2.x + dY * xf1.R.col2.y;
        var edge = 0;
        var maxDot = -Number.MAX_VALUE;
        for (var i2 = 0; i2 < count1; ++i2) {
          tVec = normals1[i2];
          var dot = tVec.x * dLocal1X + tVec.y * dLocal1Y;
          if (dot > maxDot) {
            maxDot = dot;
            edge = i2;
          }
        }
        var s = b2Collision.EdgeSeparation(poly1, xf1, edge, poly2, xf2);
        var prevEdge = parseInt(edge - 1 >= 0 ? edge - 1 : count1 - 1);
        var sPrev = b2Collision.EdgeSeparation(poly1, xf1, prevEdge, poly2, xf2);
        var nextEdge = parseInt(edge + 1 < count1 ? edge + 1 : 0);
        var sNext = b2Collision.EdgeSeparation(poly1, xf1, nextEdge, poly2, xf2);
        var bestEdge = 0;
        var bestSeparation = 0;
        var increment = 0;
        if (sPrev > s && sPrev > sNext) {
          increment = -1;
          bestEdge = prevEdge;
          bestSeparation = sPrev;
        } else if (sNext > s) {
          increment = 1;
          bestEdge = nextEdge;
          bestSeparation = sNext;
        } else {
          edgeIndex[0] = edge;
          return s;
        }
        while (true) {
          if (increment == -1) edge = bestEdge - 1 >= 0 ? bestEdge - 1 : count1 - 1;
          else edge = bestEdge + 1 < count1 ? bestEdge + 1 : 0;
          s = b2Collision.EdgeSeparation(poly1, xf1, edge, poly2, xf2);
          if (s > bestSeparation) {
            bestEdge = edge;
            bestSeparation = s;
          } else {
            break;
          }
        }
        edgeIndex[0] = bestEdge;
        return bestSeparation;
      };
      b2Collision.FindIncidentEdge = function(c, poly1, xf1, edge1, poly2, xf2) {
        if (edge1 === void 0) edge1 = 0;
        var count1 = parseInt(poly1.m_vertexCount);
        var normals1 = poly1.m_normals;
        var count2 = parseInt(poly2.m_vertexCount);
        var vertices2 = poly2.m_vertices;
        var normals2 = poly2.m_normals;
        var tMat;
        var tVec;
        tMat = xf1.R;
        tVec = normals1[edge1];
        var normal1X = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
        var normal1Y = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
        tMat = xf2.R;
        var tX = tMat.col1.x * normal1X + tMat.col1.y * normal1Y;
        normal1Y = tMat.col2.x * normal1X + tMat.col2.y * normal1Y;
        normal1X = tX;
        var index = 0;
        var minDot = Number.MAX_VALUE;
        for (var i2 = 0; i2 < count2; ++i2) {
          tVec = normals2[i2];
          var dot = normal1X * tVec.x + normal1Y * tVec.y;
          if (dot < minDot) {
            minDot = dot;
            index = i2;
          }
        }
        var tClip;
        var i1 = parseInt(index);
        var i22 = parseInt(i1 + 1 < count2 ? i1 + 1 : 0);
        tClip = c[0];
        tVec = vertices2[i1];
        tMat = xf2.R;
        tClip.v.x = xf2.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
        tClip.v.y = xf2.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
        tClip.id.features.referenceEdge = edge1;
        tClip.id.features.incidentEdge = i1;
        tClip.id.features.incidentVertex = 0;
        tClip = c[1];
        tVec = vertices2[i22];
        tMat = xf2.R;
        tClip.v.x = xf2.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
        tClip.v.y = xf2.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
        tClip.id.features.referenceEdge = edge1;
        tClip.id.features.incidentEdge = i22;
        tClip.id.features.incidentVertex = 1;
      };
      b2Collision.MakeClipPointVector = function() {
        var r = new Vector(2);
        r[0] = new ClipVertex();
        r[1] = new ClipVertex();
        return r;
      };
      b2Collision.CollidePolygons = function(manifold, polyA, xfA, polyB, xfB) {
        var cv;
        manifold.m_pointCount = 0;
        var totalRadius = polyA.m_radius + polyB.m_radius;
        var edgeA = 0;
        b2Collision.s_edgeAO[0] = edgeA;
        var separationA = b2Collision.FindMaxSeparation(b2Collision.s_edgeAO, polyA, xfA, polyB, xfB);
        edgeA = b2Collision.s_edgeAO[0];
        if (separationA > totalRadius) return;
        var edgeB = 0;
        b2Collision.s_edgeBO[0] = edgeB;
        var separationB = b2Collision.FindMaxSeparation(b2Collision.s_edgeBO, polyB, xfB, polyA, xfA);
        edgeB = b2Collision.s_edgeBO[0];
        if (separationB > totalRadius) return;
        var poly1;
        var poly2;
        var xf1;
        var xf2;
        var edge1 = 0;
        var flip = 0;
        var k_relativeTol = 0.98;
        var k_absoluteTol = 1e-3;
        var tMat;
        if (separationB > k_relativeTol * separationA + k_absoluteTol) {
          poly1 = polyB;
          poly2 = polyA;
          xf1 = xfB;
          xf2 = xfA;
          edge1 = edgeB;
          manifold.m_type = b2Manifold.e_faceB;
          flip = 1;
        } else {
          poly1 = polyA;
          poly2 = polyB;
          xf1 = xfA;
          xf2 = xfB;
          edge1 = edgeA;
          manifold.m_type = b2Manifold.e_faceA;
          flip = 0;
        }
        var incidentEdge = b2Collision.s_incidentEdge;
        b2Collision.FindIncidentEdge(incidentEdge, poly1, xf1, edge1, poly2, xf2);
        var count1 = parseInt(poly1.m_vertexCount);
        var vertices1 = poly1.m_vertices;
        var local_v11 = vertices1[edge1];
        var local_v12;
        if (edge1 + 1 < count1) {
          local_v12 = vertices1[parseInt(edge1 + 1)];
        } else {
          local_v12 = vertices1[0];
        }
        var localTangent = b2Collision.s_localTangent;
        localTangent.Set(local_v12.x - local_v11.x, local_v12.y - local_v11.y);
        localTangent.Normalize();
        var localNormal = b2Collision.s_localNormal;
        localNormal.x = localTangent.y;
        localNormal.y = -localTangent.x;
        var planePoint = b2Collision.s_planePoint;
        planePoint.Set(0.5 * (local_v11.x + local_v12.x), 0.5 * (local_v11.y + local_v12.y));
        var tangent = b2Collision.s_tangent;
        tMat = xf1.R;
        tangent.x = tMat.col1.x * localTangent.x + tMat.col2.x * localTangent.y;
        tangent.y = tMat.col1.y * localTangent.x + tMat.col2.y * localTangent.y;
        var tangent2 = b2Collision.s_tangent2;
        tangent2.x = -tangent.x;
        tangent2.y = -tangent.y;
        var normal = b2Collision.s_normal;
        normal.x = tangent.y;
        normal.y = -tangent.x;
        var v11 = b2Collision.s_v11;
        var v12 = b2Collision.s_v12;
        v11.x = xf1.position.x + (tMat.col1.x * local_v11.x + tMat.col2.x * local_v11.y);
        v11.y = xf1.position.y + (tMat.col1.y * local_v11.x + tMat.col2.y * local_v11.y);
        v12.x = xf1.position.x + (tMat.col1.x * local_v12.x + tMat.col2.x * local_v12.y);
        v12.y = xf1.position.y + (tMat.col1.y * local_v12.x + tMat.col2.y * local_v12.y);
        var frontOffset = normal.x * v11.x + normal.y * v11.y;
        var sideOffset1 = -tangent.x * v11.x - tangent.y * v11.y + totalRadius;
        var sideOffset2 = tangent.x * v12.x + tangent.y * v12.y + totalRadius;
        var clipPoints1 = b2Collision.s_clipPoints1;
        var clipPoints2 = b2Collision.s_clipPoints2;
        var np = 0;
        np = b2Collision.ClipSegmentToLine(clipPoints1, incidentEdge, tangent2, sideOffset1);
        if (np < 2) return;
        np = b2Collision.ClipSegmentToLine(clipPoints2, clipPoints1, tangent, sideOffset2);
        if (np < 2) return;
        manifold.m_localPlaneNormal.SetV(localNormal);
        manifold.m_localPoint.SetV(planePoint);
        var pointCount = 0;
        for (var i2 = 0; i2 < b2Settings.b2_maxManifoldPoints; ++i2) {
          cv = clipPoints2[i2];
          var separation = normal.x * cv.v.x + normal.y * cv.v.y - frontOffset;
          if (separation <= totalRadius) {
            var cp = manifold.m_points[pointCount];
            tMat = xf2.R;
            var tX = cv.v.x - xf2.position.x;
            var tY = cv.v.y - xf2.position.y;
            cp.m_localPoint.x = tX * tMat.col1.x + tY * tMat.col1.y;
            cp.m_localPoint.y = tX * tMat.col2.x + tY * tMat.col2.y;
            cp.m_id.Set(cv.id);
            cp.m_id.features.flip = flip;
            ++pointCount;
          }
        }
        manifold.m_pointCount = pointCount;
      };
      b2Collision.CollideCircles = function(manifold, circle1, xf1, circle2, xf2) {
        manifold.m_pointCount = 0;
        var tMat;
        var tVec;
        tMat = xf1.R;
        tVec = circle1.m_p;
        var p1X = xf1.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
        var p1Y = xf1.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
        tMat = xf2.R;
        tVec = circle2.m_p;
        var p2X = xf2.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
        var p2Y = xf2.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
        var dX = p2X - p1X;
        var dY = p2Y - p1Y;
        var distSqr = dX * dX + dY * dY;
        var radius = circle1.m_radius + circle2.m_radius;
        if (distSqr > radius * radius) {
          return;
        }
        manifold.m_type = b2Manifold.e_circles;
        manifold.m_localPoint.SetV(circle1.m_p);
        manifold.m_localPlaneNormal.SetZero();
        manifold.m_pointCount = 1;
        manifold.m_points[0].m_localPoint.SetV(circle2.m_p);
        manifold.m_points[0].m_id.key = 0;
      };
      b2Collision.CollidePolygonAndCircle = function(manifold, polygon, xf1, circle, xf2) {
        manifold.m_pointCount = 0;
        var tPoint;
        var dX = 0;
        var dY = 0;
        var positionX = 0;
        var positionY = 0;
        var tVec;
        var tMat;
        tMat = xf2.R;
        tVec = circle.m_p;
        var cX = xf2.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
        var cY = xf2.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
        dX = cX - xf1.position.x;
        dY = cY - xf1.position.y;
        tMat = xf1.R;
        var cLocalX = dX * tMat.col1.x + dY * tMat.col1.y;
        var cLocalY = dX * tMat.col2.x + dY * tMat.col2.y;
        var dist = 0;
        var normalIndex = 0;
        var separation = -Number.MAX_VALUE;
        var radius = polygon.m_radius + circle.m_radius;
        var vertexCount = parseInt(polygon.m_vertexCount);
        var vertices = polygon.m_vertices;
        var normals = polygon.m_normals;
        for (var i2 = 0; i2 < vertexCount; ++i2) {
          tVec = vertices[i2];
          dX = cLocalX - tVec.x;
          dY = cLocalY - tVec.y;
          tVec = normals[i2];
          var s = tVec.x * dX + tVec.y * dY;
          if (s > radius) {
            return;
          }
          if (s > separation) {
            separation = s;
            normalIndex = i2;
          }
        }
        var vertIndex1 = parseInt(normalIndex);
        var vertIndex2 = parseInt(vertIndex1 + 1 < vertexCount ? vertIndex1 + 1 : 0);
        var v1 = vertices[vertIndex1];
        var v2 = vertices[vertIndex2];
        if (separation < Number.MIN_VALUE) {
          manifold.m_pointCount = 1;
          manifold.m_type = b2Manifold.e_faceA;
          manifold.m_localPlaneNormal.SetV(normals[normalIndex]);
          manifold.m_localPoint.x = 0.5 * (v1.x + v2.x);
          manifold.m_localPoint.y = 0.5 * (v1.y + v2.y);
          manifold.m_points[0].m_localPoint.SetV(circle.m_p);
          manifold.m_points[0].m_id.key = 0;
          return;
        }
        var u1 = (cLocalX - v1.x) * (v2.x - v1.x) + (cLocalY - v1.y) * (v2.y - v1.y);
        var u2 = (cLocalX - v2.x) * (v1.x - v2.x) + (cLocalY - v2.y) * (v1.y - v2.y);
        if (u1 <= 0) {
          if ((cLocalX - v1.x) * (cLocalX - v1.x) + (cLocalY - v1.y) * (cLocalY - v1.y) > radius * radius) return;
          manifold.m_pointCount = 1;
          manifold.m_type = b2Manifold.e_faceA;
          manifold.m_localPlaneNormal.x = cLocalX - v1.x;
          manifold.m_localPlaneNormal.y = cLocalY - v1.y;
          manifold.m_localPlaneNormal.Normalize();
          manifold.m_localPoint.SetV(v1);
          manifold.m_points[0].m_localPoint.SetV(circle.m_p);
          manifold.m_points[0].m_id.key = 0;
        } else if (u2 <= 0) {
          if ((cLocalX - v2.x) * (cLocalX - v2.x) + (cLocalY - v2.y) * (cLocalY - v2.y) > radius * radius) return;
          manifold.m_pointCount = 1;
          manifold.m_type = b2Manifold.e_faceA;
          manifold.m_localPlaneNormal.x = cLocalX - v2.x;
          manifold.m_localPlaneNormal.y = cLocalY - v2.y;
          manifold.m_localPlaneNormal.Normalize();
          manifold.m_localPoint.SetV(v2);
          manifold.m_points[0].m_localPoint.SetV(circle.m_p);
          manifold.m_points[0].m_id.key = 0;
        } else {
          var faceCenterX = 0.5 * (v1.x + v2.x);
          var faceCenterY = 0.5 * (v1.y + v2.y);
          separation = (cLocalX - faceCenterX) * normals[vertIndex1].x + (cLocalY - faceCenterY) * normals[vertIndex1].y;
          if (separation > radius) return;
          manifold.m_pointCount = 1;
          manifold.m_type = b2Manifold.e_faceA;
          manifold.m_localPlaneNormal.x = normals[vertIndex1].x;
          manifold.m_localPlaneNormal.y = normals[vertIndex1].y;
          manifold.m_localPlaneNormal.Normalize();
          manifold.m_localPoint.Set(faceCenterX, faceCenterY);
          manifold.m_points[0].m_localPoint.SetV(circle.m_p);
          manifold.m_points[0].m_id.key = 0;
        }
      };
      b2Collision.TestOverlap = function(a, b) {
        var t1 = b.lowerBound;
        var t2 = a.upperBound;
        var d1X = t1.x - t2.x;
        var d1Y = t1.y - t2.y;
        t1 = a.lowerBound;
        t2 = b.upperBound;
        var d2X = t1.x - t2.x;
        var d2Y = t1.y - t2.y;
        if (d1X > 0 || d1Y > 0) return false;
        if (d2X > 0 || d2Y > 0) return false;
        return true;
      };
      Box2D.postDefs.push(function() {
        Box2D.Collision.b2Collision.s_incidentEdge = b2Collision.MakeClipPointVector();
        Box2D.Collision.b2Collision.s_clipPoints1 = b2Collision.MakeClipPointVector();
        Box2D.Collision.b2Collision.s_clipPoints2 = b2Collision.MakeClipPointVector();
        Box2D.Collision.b2Collision.s_edgeAO = new Vector_a2j_Number(1);
        Box2D.Collision.b2Collision.s_edgeBO = new Vector_a2j_Number(1);
        Box2D.Collision.b2Collision.s_localTangent = new b2Vec2();
        Box2D.Collision.b2Collision.s_localNormal = new b2Vec2();
        Box2D.Collision.b2Collision.s_planePoint = new b2Vec2();
        Box2D.Collision.b2Collision.s_normal = new b2Vec2();
        Box2D.Collision.b2Collision.s_tangent = new b2Vec2();
        Box2D.Collision.b2Collision.s_tangent2 = new b2Vec2();
        Box2D.Collision.b2Collision.s_v11 = new b2Vec2();
        Box2D.Collision.b2Collision.s_v12 = new b2Vec2();
        Box2D.Collision.b2Collision.b2CollidePolyTempVec = new b2Vec2();
        Box2D.Collision.b2Collision.b2_nullFeature = 255;
      });
      b2ContactID.b2ContactID = function() {
        this.features = new Features();
      };
      b2ContactID.prototype.b2ContactID = function() {
        this.features._m_id = this;
      };
      b2ContactID.prototype.Set = function(id) {
        this.key = id._key;
      };
      b2ContactID.prototype.Copy = function() {
        var id = new b2ContactID();
        id.key = this.key;
        return id;
      };
      Object.defineProperty(b2ContactID.prototype, "key", {
        enumerable: false,
        configurable: true,
        get: function() {
          return this._key;
        }
      });
      Object.defineProperty(b2ContactID.prototype, "key", {
        enumerable: false,
        configurable: true,
        set: function(value) {
          if (value === void 0) value = 0;
          this._key = value;
          this.features._referenceEdge = this._key & 255;
          this.features._incidentEdge = (this._key & 65280) >> 8 & 255;
          this.features._incidentVertex = (this._key & 16711680) >> 16 & 255;
          this.features._flip = (this._key & 4278190080) >> 24 & 255;
        }
      });
      b2ContactPoint.b2ContactPoint = function() {
        this.position = new b2Vec2();
        this.velocity = new b2Vec2();
        this.normal = new b2Vec2();
        this.id = new b2ContactID();
      };
      b2Distance.b2Distance = function() {
      };
      b2Distance.Distance = function(output, cache, input) {
        ++b2Distance.b2_gjkCalls;
        var proxyA = input.proxyA;
        var proxyB = input.proxyB;
        var transformA = input.transformA;
        var transformB = input.transformB;
        var simplex = b2Distance.s_simplex;
        simplex.ReadCache(cache, proxyA, transformA, proxyB, transformB);
        var vertices = simplex.m_vertices;
        var k_maxIters = 20;
        var saveA = b2Distance.s_saveA;
        var saveB = b2Distance.s_saveB;
        var saveCount = 0;
        var closestPoint = simplex.GetClosestPoint();
        var distanceSqr1 = closestPoint.LengthSquared();
        var distanceSqr2 = distanceSqr1;
        var i2 = 0;
        var p;
        var iter = 0;
        while (iter < k_maxIters) {
          saveCount = simplex.m_count;
          for (i2 = 0; i2 < saveCount; i2++) {
            saveA[i2] = vertices[i2].indexA;
            saveB[i2] = vertices[i2].indexB;
          }
          switch (simplex.m_count) {
            case 1:
              break;
            case 2:
              simplex.Solve2();
              break;
            case 3:
              simplex.Solve3();
              break;
            default:
              b2Settings.b2Assert(false);
          }
          if (simplex.m_count == 3) {
            break;
          }
          p = simplex.GetClosestPoint();
          distanceSqr2 = p.LengthSquared();
          if (distanceSqr2 > distanceSqr1) {
          }
          distanceSqr1 = distanceSqr2;
          var d = simplex.GetSearchDirection();
          if (d.LengthSquared() < Number.MIN_VALUE * Number.MIN_VALUE) {
            break;
          }
          var vertex = vertices[simplex.m_count];
          vertex.indexA = proxyA.GetSupport(b2Math.MulTMV(transformA.R, d.GetNegative()));
          vertex.wA = b2Math.MulX(transformA, proxyA.GetVertex(vertex.indexA));
          vertex.indexB = proxyB.GetSupport(b2Math.MulTMV(transformB.R, d));
          vertex.wB = b2Math.MulX(transformB, proxyB.GetVertex(vertex.indexB));
          vertex.w = b2Math.SubtractVV(vertex.wB, vertex.wA);
          ++iter;
          ++b2Distance.b2_gjkIters;
          var duplicate = false;
          for (i2 = 0; i2 < saveCount; i2++) {
            if (vertex.indexA == saveA[i2] && vertex.indexB == saveB[i2]) {
              duplicate = true;
              break;
            }
          }
          if (duplicate) {
            break;
          }
          ++simplex.m_count;
        }
        b2Distance.b2_gjkMaxIters = b2Math.Max(b2Distance.b2_gjkMaxIters, iter);
        simplex.GetWitnessPoints(output.pointA, output.pointB);
        output.distance = b2Math.SubtractVV(output.pointA, output.pointB).Length();
        output.iterations = iter;
        simplex.WriteCache(cache);
        if (input.useRadii) {
          var rA = proxyA.m_radius;
          var rB = proxyB.m_radius;
          if (output.distance > rA + rB && output.distance > Number.MIN_VALUE) {
            output.distance -= rA + rB;
            var normal = b2Math.SubtractVV(output.pointB, output.pointA);
            normal.Normalize();
            output.pointA.x += rA * normal.x;
            output.pointA.y += rA * normal.y;
            output.pointB.x -= rB * normal.x;
            output.pointB.y -= rB * normal.y;
          } else {
            p = new b2Vec2();
            p.x = 0.5 * (output.pointA.x + output.pointB.x);
            p.y = 0.5 * (output.pointA.y + output.pointB.y);
            output.pointA.x = output.pointB.x = p.x;
            output.pointA.y = output.pointB.y = p.y;
            output.distance = 0;
          }
        }
      };
      Box2D.postDefs.push(function() {
        Box2D.Collision.b2Distance.s_simplex = new b2Simplex();
        Box2D.Collision.b2Distance.s_saveA = new Vector_a2j_Number(3);
        Box2D.Collision.b2Distance.s_saveB = new Vector_a2j_Number(3);
      });
      b2DistanceInput.b2DistanceInput = function() {
      };
      b2DistanceOutput.b2DistanceOutput = function() {
        this.pointA = new b2Vec2();
        this.pointB = new b2Vec2();
      };
      b2DistanceProxy.b2DistanceProxy = function() {
      };
      b2DistanceProxy.prototype.Set = function(shape) {
        switch (shape.GetType()) {
          case b2Shape.e_circleShape:
            {
              var circle = shape instanceof b2CircleShape ? shape : null;
              this.m_vertices = new Vector(1, true);
              this.m_vertices[0] = circle.m_p;
              this.m_count = 1;
              this.m_radius = circle.m_radius;
            }
            break;
          case b2Shape.e_polygonShape:
            {
              var polygon = shape instanceof b2PolygonShape ? shape : null;
              this.m_vertices = polygon.m_vertices;
              this.m_count = polygon.m_vertexCount;
              this.m_radius = polygon.m_radius;
            }
            break;
          default:
            b2Settings.b2Assert(false);
        }
      };
      b2DistanceProxy.prototype.GetSupport = function(d) {
        var bestIndex = 0;
        var bestValue = this.m_vertices[0].x * d.x + this.m_vertices[0].y * d.y;
        for (var i2 = 1; i2 < this.m_count; ++i2) {
          var value = this.m_vertices[i2].x * d.x + this.m_vertices[i2].y * d.y;
          if (value > bestValue) {
            bestIndex = i2;
            bestValue = value;
          }
        }
        return bestIndex;
      };
      b2DistanceProxy.prototype.GetSupportVertex = function(d) {
        var bestIndex = 0;
        var bestValue = this.m_vertices[0].x * d.x + this.m_vertices[0].y * d.y;
        for (var i2 = 1; i2 < this.m_count; ++i2) {
          var value = this.m_vertices[i2].x * d.x + this.m_vertices[i2].y * d.y;
          if (value > bestValue) {
            bestIndex = i2;
            bestValue = value;
          }
        }
        return this.m_vertices[bestIndex];
      };
      b2DistanceProxy.prototype.GetVertexCount = function() {
        return this.m_count;
      };
      b2DistanceProxy.prototype.GetVertex = function(index) {
        if (index === void 0) index = 0;
        b2Settings.b2Assert(0 <= index && index < this.m_count);
        return this.m_vertices[index];
      };
      b2DynamicTree.b2DynamicTree = function() {
      };
      b2DynamicTree.prototype.b2DynamicTree = function() {
        this.m_root = null;
        this.m_freeList = null;
        this.m_path = 0;
        this.m_insertionCount = 0;
      };
      b2DynamicTree.prototype.CreateProxy = function(aabb, userData) {
        var node = this.AllocateNode();
        var extendX = b2Settings.b2_aabbExtension;
        var extendY = b2Settings.b2_aabbExtension;
        node.aabb.lowerBound.x = aabb.lowerBound.x - extendX;
        node.aabb.lowerBound.y = aabb.lowerBound.y - extendY;
        node.aabb.upperBound.x = aabb.upperBound.x + extendX;
        node.aabb.upperBound.y = aabb.upperBound.y + extendY;
        node.userData = userData;
        this.InsertLeaf(node);
        return node;
      };
      b2DynamicTree.prototype.DestroyProxy = function(proxy) {
        this.RemoveLeaf(proxy);
        this.FreeNode(proxy);
      };
      b2DynamicTree.prototype.MoveProxy = function(proxy, aabb, displacement) {
        b2Settings.b2Assert(proxy.IsLeaf());
        if (proxy.aabb.Contains(aabb)) {
          return false;
        }
        this.RemoveLeaf(proxy);
        var extendX = b2Settings.b2_aabbExtension + b2Settings.b2_aabbMultiplier * (displacement.x > 0 ? displacement.x : -displacement.x);
        var extendY = b2Settings.b2_aabbExtension + b2Settings.b2_aabbMultiplier * (displacement.y > 0 ? displacement.y : -displacement.y);
        proxy.aabb.lowerBound.x = aabb.lowerBound.x - extendX;
        proxy.aabb.lowerBound.y = aabb.lowerBound.y - extendY;
        proxy.aabb.upperBound.x = aabb.upperBound.x + extendX;
        proxy.aabb.upperBound.y = aabb.upperBound.y + extendY;
        this.InsertLeaf(proxy);
        return true;
      };
      b2DynamicTree.prototype.Rebalance = function(iterations) {
        if (iterations === void 0) iterations = 0;
        if (this.m_root == null) return;
        for (var i2 = 0; i2 < iterations; i2++) {
          var node = this.m_root;
          var bit = 0;
          while (node.IsLeaf() == false) {
            node = this.m_path >> bit & 1 ? node.child2 : node.child1;
            bit = bit + 1 & 31;
          }
          ++this.m_path;
          this.RemoveLeaf(node);
          this.InsertLeaf(node);
        }
      };
      b2DynamicTree.prototype.GetFatAABB = function(proxy) {
        return proxy.aabb;
      };
      b2DynamicTree.prototype.GetUserData = function(proxy) {
        return proxy.userData;
      };
      b2DynamicTree.prototype.Query = function(callback, aabb) {
        if (this.m_root == null) return;
        var stack = new Vector();
        var count = 0;
        stack[count++] = this.m_root;
        while (count > 0) {
          var node = stack[--count];
          if (node.aabb.TestOverlap(aabb)) {
            if (node.IsLeaf()) {
              var proceed = callback(node);
              if (!proceed) return;
            } else {
              stack[count++] = node.child1;
              stack[count++] = node.child2;
            }
          }
        }
      };
      b2DynamicTree.prototype.RayCast = function(callback, input) {
        if (this.m_root == null) return;
        var p1 = input.p1;
        var p2 = input.p2;
        var r = b2Math.SubtractVV(p1, p2);
        r.Normalize();
        var v = b2Math.CrossFV(1, r);
        var abs_v = b2Math.AbsV(v);
        var maxFraction = input.maxFraction;
        var segmentAABB = new b2AABB();
        var tX = 0;
        var tY = 0;
        {
          tX = p1.x + maxFraction * (p2.x - p1.x);
          tY = p1.y + maxFraction * (p2.y - p1.y);
          segmentAABB.lowerBound.x = Math.min(p1.x, tX);
          segmentAABB.lowerBound.y = Math.min(p1.y, tY);
          segmentAABB.upperBound.x = Math.max(p1.x, tX);
          segmentAABB.upperBound.y = Math.max(p1.y, tY);
        }
        var stack = new Vector();
        var count = 0;
        stack[count++] = this.m_root;
        while (count > 0) {
          var node = stack[--count];
          if (node.aabb.TestOverlap(segmentAABB) == false) {
            continue;
          }
          var c = node.aabb.GetCenter();
          var h = node.aabb.GetExtents();
          var separation = Math.abs(v.x * (p1.x - c.x) + v.y * (p1.y - c.y)) - abs_v.x * h.x - abs_v.y * h.y;
          if (separation > 0) continue;
          if (node.IsLeaf()) {
            var subInput = new b2RayCastInput();
            subInput.p1 = input.p1;
            subInput.p2 = input.p2;
            subInput.maxFraction = input.maxFraction;
            maxFraction = callback(subInput, node);
            if (maxFraction == 0) return;
            if (maxFraction > 0) {
              tX = p1.x + maxFraction * (p2.x - p1.x);
              tY = p1.y + maxFraction * (p2.y - p1.y);
              segmentAABB.lowerBound.x = Math.min(p1.x, tX);
              segmentAABB.lowerBound.y = Math.min(p1.y, tY);
              segmentAABB.upperBound.x = Math.max(p1.x, tX);
              segmentAABB.upperBound.y = Math.max(p1.y, tY);
            }
          } else {
            stack[count++] = node.child1;
            stack[count++] = node.child2;
          }
        }
      };
      b2DynamicTree.prototype.AllocateNode = function() {
        if (this.m_freeList) {
          var node = this.m_freeList;
          this.m_freeList = node.parent;
          node.parent = null;
          node.child1 = null;
          node.child2 = null;
          return node;
        }
        return new b2DynamicTreeNode();
      };
      b2DynamicTree.prototype.FreeNode = function(node) {
        node.parent = this.m_freeList;
        this.m_freeList = node;
      };
      b2DynamicTree.prototype.InsertLeaf = function(leaf) {
        ++this.m_insertionCount;
        if (this.m_root == null) {
          this.m_root = leaf;
          this.m_root.parent = null;
          return;
        }
        var center = leaf.aabb.GetCenter();
        var sibling = this.m_root;
        if (sibling.IsLeaf() == false) {
          do {
            var child1 = sibling.child1;
            var child2 = sibling.child2;
            var norm1 = Math.abs((child1.aabb.lowerBound.x + child1.aabb.upperBound.x) / 2 - center.x) + Math.abs((child1.aabb.lowerBound.y + child1.aabb.upperBound.y) / 2 - center.y);
            var norm2 = Math.abs((child2.aabb.lowerBound.x + child2.aabb.upperBound.x) / 2 - center.x) + Math.abs((child2.aabb.lowerBound.y + child2.aabb.upperBound.y) / 2 - center.y);
            if (norm1 < norm2) {
              sibling = child1;
            } else {
              sibling = child2;
            }
          } while (sibling.IsLeaf() == false);
        }
        var node1 = sibling.parent;
        var node2 = this.AllocateNode();
        node2.parent = node1;
        node2.userData = null;
        node2.aabb.Combine(leaf.aabb, sibling.aabb);
        if (node1) {
          if (sibling.parent.child1 == sibling) {
            node1.child1 = node2;
          } else {
            node1.child2 = node2;
          }
          node2.child1 = sibling;
          node2.child2 = leaf;
          sibling.parent = node2;
          leaf.parent = node2;
          do {
            if (node1.aabb.Contains(node2.aabb)) break;
            node1.aabb.Combine(node1.child1.aabb, node1.child2.aabb);
            node2 = node1;
            node1 = node1.parent;
          } while (node1);
        } else {
          node2.child1 = sibling;
          node2.child2 = leaf;
          sibling.parent = node2;
          leaf.parent = node2;
          this.m_root = node2;
        }
      };
      b2DynamicTree.prototype.RemoveLeaf = function(leaf) {
        if (leaf == this.m_root) {
          this.m_root = null;
          return;
        }
        var node2 = leaf.parent;
        var node1 = node2.parent;
        var sibling;
        if (node2.child1 == leaf) {
          sibling = node2.child2;
        } else {
          sibling = node2.child1;
        }
        if (node1) {
          if (node1.child1 == node2) {
            node1.child1 = sibling;
          } else {
            node1.child2 = sibling;
          }
          sibling.parent = node1;
          this.FreeNode(node2);
          while (node1) {
            var oldAABB = node1.aabb;
            node1.aabb = b2AABB.Combine(node1.child1.aabb, node1.child2.aabb);
            if (oldAABB.Contains(node1.aabb)) break;
            node1 = node1.parent;
          }
        } else {
          this.m_root = sibling;
          sibling.parent = null;
          this.FreeNode(node2);
        }
      };
      b2DynamicTreeBroadPhase.b2DynamicTreeBroadPhase = function() {
        this.m_tree = new b2DynamicTree();
        this.m_moveBuffer = new Vector();
        this.m_pairBuffer = new Vector();
        this.m_pairCount = 0;
      };
      b2DynamicTreeBroadPhase.prototype.CreateProxy = function(aabb, userData) {
        var proxy = this.m_tree.CreateProxy(aabb, userData);
        ++this.m_proxyCount;
        this.BufferMove(proxy);
        return proxy;
      };
      b2DynamicTreeBroadPhase.prototype.DestroyProxy = function(proxy) {
        this.UnBufferMove(proxy);
        --this.m_proxyCount;
        this.m_tree.DestroyProxy(proxy);
      };
      b2DynamicTreeBroadPhase.prototype.MoveProxy = function(proxy, aabb, displacement) {
        var buffer = this.m_tree.MoveProxy(proxy, aabb, displacement);
        if (buffer) {
          this.BufferMove(proxy);
        }
      };
      b2DynamicTreeBroadPhase.prototype.TestOverlap = function(proxyA, proxyB) {
        var aabbA = this.m_tree.GetFatAABB(proxyA);
        var aabbB = this.m_tree.GetFatAABB(proxyB);
        return aabbA.TestOverlap(aabbB);
      };
      b2DynamicTreeBroadPhase.prototype.GetUserData = function(proxy) {
        return this.m_tree.GetUserData(proxy);
      };
      b2DynamicTreeBroadPhase.prototype.GetFatAABB = function(proxy) {
        return this.m_tree.GetFatAABB(proxy);
      };
      b2DynamicTreeBroadPhase.prototype.GetProxyCount = function() {
        return this.m_proxyCount;
      };
      b2DynamicTreeBroadPhase.prototype.UpdatePairs = function(callback) {
        var __this = this;
        __this.m_pairCount = 0;
        var i2 = 0, queryProxy;
        for (i2 = 0; i2 < __this.m_moveBuffer.length; ++i2) {
          let QueryCallback2 = function(proxy) {
            if (proxy == queryProxy) return true;
            if (__this.m_pairCount == __this.m_pairBuffer.length) {
              __this.m_pairBuffer[__this.m_pairCount] = new b2DynamicTreePair();
            }
            var pair2 = __this.m_pairBuffer[__this.m_pairCount];
            pair2.proxyA = proxy < queryProxy ? proxy : queryProxy;
            pair2.proxyB = proxy >= queryProxy ? proxy : queryProxy;
            ++__this.m_pairCount;
            return true;
          };
          var QueryCallback = QueryCallback2;
          queryProxy = __this.m_moveBuffer[i2];
          ;
          var fatAABB = __this.m_tree.GetFatAABB(queryProxy);
          __this.m_tree.Query(QueryCallback2, fatAABB);
        }
        __this.m_moveBuffer.length = 0;
        for (var i2 = 0; i2 < __this.m_pairCount; ) {
          var primaryPair = __this.m_pairBuffer[i2];
          var userDataA = __this.m_tree.GetUserData(primaryPair.proxyA);
          var userDataB = __this.m_tree.GetUserData(primaryPair.proxyB);
          callback(userDataA, userDataB);
          ++i2;
          while (i2 < __this.m_pairCount) {
            var pair = __this.m_pairBuffer[i2];
            if (pair.proxyA != primaryPair.proxyA || pair.proxyB != primaryPair.proxyB) {
              break;
            }
            ++i2;
          }
        }
      };
      b2DynamicTreeBroadPhase.prototype.Query = function(callback, aabb) {
        this.m_tree.Query(callback, aabb);
      };
      b2DynamicTreeBroadPhase.prototype.RayCast = function(callback, input) {
        this.m_tree.RayCast(callback, input);
      };
      b2DynamicTreeBroadPhase.prototype.Validate = function() {
      };
      b2DynamicTreeBroadPhase.prototype.Rebalance = function(iterations) {
        if (iterations === void 0) iterations = 0;
        this.m_tree.Rebalance(iterations);
      };
      b2DynamicTreeBroadPhase.prototype.BufferMove = function(proxy) {
        this.m_moveBuffer[this.m_moveBuffer.length] = proxy;
      };
      b2DynamicTreeBroadPhase.prototype.UnBufferMove = function(proxy) {
        var i2 = parseInt(this.m_moveBuffer.indexOf(proxy));
        this.m_moveBuffer.splice(i2, 1);
      };
      b2DynamicTreeBroadPhase.prototype.ComparePairs = function(pair1, pair2) {
        return 0;
      };
      b2DynamicTreeBroadPhase.__implements = {};
      b2DynamicTreeBroadPhase.__implements[IBroadPhase] = true;
      b2DynamicTreeNode.b2DynamicTreeNode = function() {
        this.aabb = new b2AABB();
      };
      b2DynamicTreeNode.prototype.IsLeaf = function() {
        return this.child1 == null;
      };
      b2DynamicTreePair.b2DynamicTreePair = function() {
      };
      b2Manifold.b2Manifold = function() {
        this.m_pointCount = 0;
      };
      b2Manifold.prototype.b2Manifold = function() {
        this.m_points = new Vector(b2Settings.b2_maxManifoldPoints);
        for (var i2 = 0; i2 < b2Settings.b2_maxManifoldPoints; i2++) {
          this.m_points[i2] = new b2ManifoldPoint();
        }
        this.m_localPlaneNormal = new b2Vec2();
        this.m_localPoint = new b2Vec2();
      };
      b2Manifold.prototype.Reset = function() {
        for (var i2 = 0; i2 < b2Settings.b2_maxManifoldPoints; i2++) {
          (this.m_points[i2] instanceof b2ManifoldPoint ? this.m_points[i2] : null).Reset();
        }
        this.m_localPlaneNormal.SetZero();
        this.m_localPoint.SetZero();
        this.m_type = 0;
        this.m_pointCount = 0;
      };
      b2Manifold.prototype.Set = function(m) {
        this.m_pointCount = m.m_pointCount;
        for (var i2 = 0; i2 < b2Settings.b2_maxManifoldPoints; i2++) {
          (this.m_points[i2] instanceof b2ManifoldPoint ? this.m_points[i2] : null).Set(m.m_points[i2]);
        }
        this.m_localPlaneNormal.SetV(m.m_localPlaneNormal);
        this.m_localPoint.SetV(m.m_localPoint);
        this.m_type = m.m_type;
      };
      b2Manifold.prototype.Copy = function() {
        var copy = new b2Manifold();
        copy.Set(this);
        return copy;
      };
      Box2D.postDefs.push(function() {
        Box2D.Collision.b2Manifold.e_circles = 1;
        Box2D.Collision.b2Manifold.e_faceA = 2;
        Box2D.Collision.b2Manifold.e_faceB = 4;
      });
      b2ManifoldPoint.b2ManifoldPoint = function() {
        this.m_localPoint = new b2Vec2();
        this.m_id = new b2ContactID();
      };
      b2ManifoldPoint.prototype.b2ManifoldPoint = function() {
        this.Reset();
      };
      b2ManifoldPoint.prototype.Reset = function() {
        this.m_localPoint.SetZero();
        this.m_normalImpulse = 0;
        this.m_tangentImpulse = 0;
        this.m_id.key = 0;
      };
      b2ManifoldPoint.prototype.Set = function(m) {
        this.m_localPoint.SetV(m.m_localPoint);
        this.m_normalImpulse = m.m_normalImpulse;
        this.m_tangentImpulse = m.m_tangentImpulse;
        this.m_id.Set(m.m_id);
      };
      b2Point.b2Point = function() {
        this.p = new b2Vec2();
      };
      b2Point.prototype.Support = function(xf, vX, vY) {
        if (vX === void 0) vX = 0;
        if (vY === void 0) vY = 0;
        return this.p;
      };
      b2Point.prototype.GetFirstVertex = function(xf) {
        return this.p;
      };
      b2RayCastInput.b2RayCastInput = function() {
        this.p1 = new b2Vec2();
        this.p2 = new b2Vec2();
      };
      b2RayCastInput.prototype.b2RayCastInput = function(p1, p2, maxFraction) {
        if (p1 === void 0) p1 = null;
        if (p2 === void 0) p2 = null;
        if (maxFraction === void 0) maxFraction = 1;
        if (p1) this.p1.SetV(p1);
        if (p2) this.p2.SetV(p2);
        this.maxFraction = maxFraction;
      };
      b2RayCastOutput.b2RayCastOutput = function() {
        this.normal = new b2Vec2();
      };
      b2Segment.b2Segment = function() {
        this.p1 = new b2Vec2();
        this.p2 = new b2Vec2();
      };
      b2Segment.prototype.TestSegment = function(lambda, normal, segment, maxLambda) {
        if (maxLambda === void 0) maxLambda = 0;
        var s = segment.p1;
        var rX = segment.p2.x - s.x;
        var rY = segment.p2.y - s.y;
        var dX = this.p2.x - this.p1.x;
        var dY = this.p2.y - this.p1.y;
        var nX = dY;
        var nY = -dX;
        var k_slop = 100 * Number.MIN_VALUE;
        var denom = -(rX * nX + rY * nY);
        if (denom > k_slop) {
          var bX = s.x - this.p1.x;
          var bY = s.y - this.p1.y;
          var a = bX * nX + bY * nY;
          if (0 <= a && a <= maxLambda * denom) {
            var mu2 = -rX * bY + rY * bX;
            if (-k_slop * denom <= mu2 && mu2 <= denom * (1 + k_slop)) {
              a /= denom;
              var nLen = Math.sqrt(nX * nX + nY * nY);
              nX /= nLen;
              nY /= nLen;
              lambda[0] = a;
              normal.Set(nX, nY);
              return true;
            }
          }
        }
        return false;
      };
      b2Segment.prototype.Extend = function(aabb) {
        this.ExtendForward(aabb);
        this.ExtendBackward(aabb);
      };
      b2Segment.prototype.ExtendForward = function(aabb) {
        var dX = this.p2.x - this.p1.x;
        var dY = this.p2.y - this.p1.y;
        var lambda = Math.min(
          dX > 0 ? (aabb.upperBound.x - this.p1.x) / dX : dX < 0 ? (aabb.lowerBound.x - this.p1.x) / dX : Number.POSITIVE_INFINITY,
          dY > 0 ? (aabb.upperBound.y - this.p1.y) / dY : dY < 0 ? (aabb.lowerBound.y - this.p1.y) / dY : Number.POSITIVE_INFINITY
        );
        this.p2.x = this.p1.x + dX * lambda;
        this.p2.y = this.p1.y + dY * lambda;
      };
      b2Segment.prototype.ExtendBackward = function(aabb) {
        var dX = -this.p2.x + this.p1.x;
        var dY = -this.p2.y + this.p1.y;
        var lambda = Math.min(
          dX > 0 ? (aabb.upperBound.x - this.p2.x) / dX : dX < 0 ? (aabb.lowerBound.x - this.p2.x) / dX : Number.POSITIVE_INFINITY,
          dY > 0 ? (aabb.upperBound.y - this.p2.y) / dY : dY < 0 ? (aabb.lowerBound.y - this.p2.y) / dY : Number.POSITIVE_INFINITY
        );
        this.p1.x = this.p2.x + dX * lambda;
        this.p1.y = this.p2.y + dY * lambda;
      };
      b2SeparationFunction.b2SeparationFunction = function() {
        this.m_localPoint = new b2Vec2();
        this.m_axis = new b2Vec2();
      };
      b2SeparationFunction.prototype.Initialize = function(cache, proxyA, transformA, proxyB, transformB) {
        this.m_proxyA = proxyA;
        this.m_proxyB = proxyB;
        var count = parseInt(cache.count);
        b2Settings.b2Assert(0 < count && count < 3);
        var localPointA;
        var localPointA1;
        var localPointA2;
        var localPointB;
        var localPointB1;
        var localPointB2;
        var pointAX = 0;
        var pointAY = 0;
        var pointBX = 0;
        var pointBY = 0;
        var normalX = 0;
        var normalY = 0;
        var tMat;
        var tVec;
        var s = 0;
        var sgn = 0;
        if (count == 1) {
          this.m_type = b2SeparationFunction.e_points;
          localPointA = this.m_proxyA.GetVertex(cache.indexA[0]);
          localPointB = this.m_proxyB.GetVertex(cache.indexB[0]);
          tVec = localPointA;
          tMat = transformA.R;
          pointAX = transformA.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
          pointAY = transformA.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
          tVec = localPointB;
          tMat = transformB.R;
          pointBX = transformB.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
          pointBY = transformB.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
          this.m_axis.x = pointBX - pointAX;
          this.m_axis.y = pointBY - pointAY;
          this.m_axis.Normalize();
        } else if (cache.indexB[0] == cache.indexB[1]) {
          this.m_type = b2SeparationFunction.e_faceA;
          localPointA1 = this.m_proxyA.GetVertex(cache.indexA[0]);
          localPointA2 = this.m_proxyA.GetVertex(cache.indexA[1]);
          localPointB = this.m_proxyB.GetVertex(cache.indexB[0]);
          this.m_localPoint.x = 0.5 * (localPointA1.x + localPointA2.x);
          this.m_localPoint.y = 0.5 * (localPointA1.y + localPointA2.y);
          this.m_axis = b2Math.CrossVF(b2Math.SubtractVV(localPointA2, localPointA1), 1);
          this.m_axis.Normalize();
          tVec = this.m_axis;
          tMat = transformA.R;
          normalX = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
          normalY = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
          tVec = this.m_localPoint;
          tMat = transformA.R;
          pointAX = transformA.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
          pointAY = transformA.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
          tVec = localPointB;
          tMat = transformB.R;
          pointBX = transformB.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
          pointBY = transformB.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
          s = (pointBX - pointAX) * normalX + (pointBY - pointAY) * normalY;
          if (s < 0) {
            this.m_axis.NegativeSelf();
          }
        } else if (cache.indexA[0] == cache.indexA[0]) {
          this.m_type = b2SeparationFunction.e_faceB;
          localPointB1 = this.m_proxyB.GetVertex(cache.indexB[0]);
          localPointB2 = this.m_proxyB.GetVertex(cache.indexB[1]);
          localPointA = this.m_proxyA.GetVertex(cache.indexA[0]);
          this.m_localPoint.x = 0.5 * (localPointB1.x + localPointB2.x);
          this.m_localPoint.y = 0.5 * (localPointB1.y + localPointB2.y);
          this.m_axis = b2Math.CrossVF(b2Math.SubtractVV(localPointB2, localPointB1), 1);
          this.m_axis.Normalize();
          tVec = this.m_axis;
          tMat = transformB.R;
          normalX = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
          normalY = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
          tVec = this.m_localPoint;
          tMat = transformB.R;
          pointBX = transformB.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
          pointBY = transformB.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
          tVec = localPointA;
          tMat = transformA.R;
          pointAX = transformA.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
          pointAY = transformA.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
          s = (pointAX - pointBX) * normalX + (pointAY - pointBY) * normalY;
          if (s < 0) {
            this.m_axis.NegativeSelf();
          }
        } else {
          localPointA1 = this.m_proxyA.GetVertex(cache.indexA[0]);
          localPointA2 = this.m_proxyA.GetVertex(cache.indexA[1]);
          localPointB1 = this.m_proxyB.GetVertex(cache.indexB[0]);
          localPointB2 = this.m_proxyB.GetVertex(cache.indexB[1]);
          var pA = b2Math.MulX(transformA, localPointA);
          var dA = b2Math.MulMV(transformA.R, b2Math.SubtractVV(localPointA2, localPointA1));
          var pB = b2Math.MulX(transformB, localPointB);
          var dB = b2Math.MulMV(transformB.R, b2Math.SubtractVV(localPointB2, localPointB1));
          var a = dA.x * dA.x + dA.y * dA.y;
          var e = dB.x * dB.x + dB.y * dB.y;
          var r = b2Math.SubtractVV(dB, dA);
          var c = dA.x * r.x + dA.y * r.y;
          var f = dB.x * r.x + dB.y * r.y;
          var b = dA.x * dB.x + dA.y * dB.y;
          var denom = a * e - b * b;
          s = 0;
          if (denom != 0) {
            s = b2Math.Clamp((b * f - c * e) / denom, 0, 1);
          }
          var t = (b * s + f) / e;
          if (t < 0) {
            t = 0;
            s = b2Math.Clamp((b - c) / a, 0, 1);
          }
          localPointA = new b2Vec2();
          localPointA.x = localPointA1.x + s * (localPointA2.x - localPointA1.x);
          localPointA.y = localPointA1.y + s * (localPointA2.y - localPointA1.y);
          localPointB = new b2Vec2();
          localPointB.x = localPointB1.x + s * (localPointB2.x - localPointB1.x);
          localPointB.y = localPointB1.y + s * (localPointB2.y - localPointB1.y);
          if (s == 0 || s == 1) {
            this.m_type = b2SeparationFunction.e_faceB;
            this.m_axis = b2Math.CrossVF(b2Math.SubtractVV(localPointB2, localPointB1), 1);
            this.m_axis.Normalize();
            this.m_localPoint = localPointB;
            tVec = this.m_axis;
            tMat = transformB.R;
            normalX = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
            normalY = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
            tVec = this.m_localPoint;
            tMat = transformB.R;
            pointBX = transformB.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
            pointBY = transformB.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
            tVec = localPointA;
            tMat = transformA.R;
            pointAX = transformA.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
            pointAY = transformA.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
            sgn = (pointAX - pointBX) * normalX + (pointAY - pointBY) * normalY;
            if (s < 0) {
              this.m_axis.NegativeSelf();
            }
          } else {
            this.m_type = b2SeparationFunction.e_faceA;
            this.m_axis = b2Math.CrossVF(b2Math.SubtractVV(localPointA2, localPointA1), 1);
            this.m_localPoint = localPointA;
            tVec = this.m_axis;
            tMat = transformA.R;
            normalX = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
            normalY = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
            tVec = this.m_localPoint;
            tMat = transformA.R;
            pointAX = transformA.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
            pointAY = transformA.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
            tVec = localPointB;
            tMat = transformB.R;
            pointBX = transformB.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
            pointBY = transformB.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
            sgn = (pointBX - pointAX) * normalX + (pointBY - pointAY) * normalY;
            if (s < 0) {
              this.m_axis.NegativeSelf();
            }
          }
        }
      };
      b2SeparationFunction.prototype.Evaluate = function(transformA, transformB) {
        var axisA;
        var axisB;
        var localPointA;
        var localPointB;
        var pointA;
        var pointB;
        var seperation = 0;
        var normal;
        switch (this.m_type) {
          case b2SeparationFunction.e_points: {
            axisA = b2Math.MulTMV(transformA.R, this.m_axis);
            axisB = b2Math.MulTMV(transformB.R, this.m_axis.GetNegative());
            localPointA = this.m_proxyA.GetSupportVertex(axisA);
            localPointB = this.m_proxyB.GetSupportVertex(axisB);
            pointA = b2Math.MulX(transformA, localPointA);
            pointB = b2Math.MulX(transformB, localPointB);
            seperation = (pointB.x - pointA.x) * this.m_axis.x + (pointB.y - pointA.y) * this.m_axis.y;
            return seperation;
          }
          case b2SeparationFunction.e_faceA: {
            normal = b2Math.MulMV(transformA.R, this.m_axis);
            pointA = b2Math.MulX(transformA, this.m_localPoint);
            axisB = b2Math.MulTMV(transformB.R, normal.GetNegative());
            localPointB = this.m_proxyB.GetSupportVertex(axisB);
            pointB = b2Math.MulX(transformB, localPointB);
            seperation = (pointB.x - pointA.x) * normal.x + (pointB.y - pointA.y) * normal.y;
            return seperation;
          }
          case b2SeparationFunction.e_faceB: {
            normal = b2Math.MulMV(transformB.R, this.m_axis);
            pointB = b2Math.MulX(transformB, this.m_localPoint);
            axisA = b2Math.MulTMV(transformA.R, normal.GetNegative());
            localPointA = this.m_proxyA.GetSupportVertex(axisA);
            pointA = b2Math.MulX(transformA, localPointA);
            seperation = (pointA.x - pointB.x) * normal.x + (pointA.y - pointB.y) * normal.y;
            return seperation;
          }
          default:
            b2Settings.b2Assert(false);
            return 0;
        }
      };
      Box2D.postDefs.push(function() {
        Box2D.Collision.b2SeparationFunction.e_points = 1;
        Box2D.Collision.b2SeparationFunction.e_faceA = 2;
        Box2D.Collision.b2SeparationFunction.e_faceB = 4;
      });
      b2Simplex.b2Simplex = function() {
        this.m_v1 = new b2SimplexVertex();
        this.m_v2 = new b2SimplexVertex();
        this.m_v3 = new b2SimplexVertex();
        this.m_vertices = new Vector(3);
      };
      b2Simplex.prototype.b2Simplex = function() {
        this.m_vertices[0] = this.m_v1;
        this.m_vertices[1] = this.m_v2;
        this.m_vertices[2] = this.m_v3;
      };
      b2Simplex.prototype.ReadCache = function(cache, proxyA, transformA, proxyB, transformB) {
        b2Settings.b2Assert(0 <= cache.count && cache.count <= 3);
        var wALocal;
        var wBLocal;
        this.m_count = cache.count;
        var vertices = this.m_vertices;
        for (var i2 = 0; i2 < this.m_count; i2++) {
          var v = vertices[i2];
          v.indexA = cache.indexA[i2];
          v.indexB = cache.indexB[i2];
          wALocal = proxyA.GetVertex(v.indexA);
          wBLocal = proxyB.GetVertex(v.indexB);
          v.wA = b2Math.MulX(transformA, wALocal);
          v.wB = b2Math.MulX(transformB, wBLocal);
          v.w = b2Math.SubtractVV(v.wB, v.wA);
          v.a = 0;
        }
        if (this.m_count > 1) {
          var metric1 = cache.metric;
          var metric2 = this.GetMetric();
          if (metric2 < 0.5 * metric1 || 2 * metric1 < metric2 || metric2 < Number.MIN_VALUE) {
            this.m_count = 0;
          }
        }
        if (this.m_count == 0) {
          v = vertices[0];
          v.indexA = 0;
          v.indexB = 0;
          wALocal = proxyA.GetVertex(0);
          wBLocal = proxyB.GetVertex(0);
          v.wA = b2Math.MulX(transformA, wALocal);
          v.wB = b2Math.MulX(transformB, wBLocal);
          v.w = b2Math.SubtractVV(v.wB, v.wA);
          this.m_count = 1;
        }
      };
      b2Simplex.prototype.WriteCache = function(cache) {
        cache.metric = this.GetMetric();
        cache.count = Box2D.parseUInt(this.m_count);
        var vertices = this.m_vertices;
        for (var i2 = 0; i2 < this.m_count; i2++) {
          cache.indexA[i2] = Box2D.parseUInt(vertices[i2].indexA);
          cache.indexB[i2] = Box2D.parseUInt(vertices[i2].indexB);
        }
      };
      b2Simplex.prototype.GetSearchDirection = function() {
        switch (this.m_count) {
          case 1:
            return this.m_v1.w.GetNegative();
          case 2: {
            var e12 = b2Math.SubtractVV(this.m_v2.w, this.m_v1.w);
            var sgn = b2Math.CrossVV(e12, this.m_v1.w.GetNegative());
            if (sgn > 0) {
              return b2Math.CrossFV(1, e12);
            } else {
              return b2Math.CrossVF(e12, 1);
            }
          }
          default:
            b2Settings.b2Assert(false);
            return new b2Vec2();
        }
      };
      b2Simplex.prototype.GetClosestPoint = function() {
        switch (this.m_count) {
          case 0:
            b2Settings.b2Assert(false);
            return new b2Vec2();
          case 1:
            return this.m_v1.w;
          case 2:
            return new b2Vec2(this.m_v1.a * this.m_v1.w.x + this.m_v2.a * this.m_v2.w.x, this.m_v1.a * this.m_v1.w.y + this.m_v2.a * this.m_v2.w.y);
          default:
            b2Settings.b2Assert(false);
            return new b2Vec2();
        }
      };
      b2Simplex.prototype.GetWitnessPoints = function(pA, pB) {
        switch (this.m_count) {
          case 0:
            b2Settings.b2Assert(false);
            break;
          case 1:
            pA.SetV(this.m_v1.wA);
            pB.SetV(this.m_v1.wB);
            break;
          case 2:
            pA.x = this.m_v1.a * this.m_v1.wA.x + this.m_v2.a * this.m_v2.wA.x;
            pA.y = this.m_v1.a * this.m_v1.wA.y + this.m_v2.a * this.m_v2.wA.y;
            pB.x = this.m_v1.a * this.m_v1.wB.x + this.m_v2.a * this.m_v2.wB.x;
            pB.y = this.m_v1.a * this.m_v1.wB.y + this.m_v2.a * this.m_v2.wB.y;
            break;
          case 3:
            pB.x = pA.x = this.m_v1.a * this.m_v1.wA.x + this.m_v2.a * this.m_v2.wA.x + this.m_v3.a * this.m_v3.wA.x;
            pB.y = pA.y = this.m_v1.a * this.m_v1.wA.y + this.m_v2.a * this.m_v2.wA.y + this.m_v3.a * this.m_v3.wA.y;
            break;
          default:
            b2Settings.b2Assert(false);
            break;
        }
      };
      b2Simplex.prototype.GetMetric = function() {
        switch (this.m_count) {
          case 0:
            b2Settings.b2Assert(false);
            return 0;
          case 1:
            return 0;
          case 2:
            return b2Math.SubtractVV(this.m_v1.w, this.m_v2.w).Length();
          case 3:
            return b2Math.CrossVV(b2Math.SubtractVV(this.m_v2.w, this.m_v1.w), b2Math.SubtractVV(this.m_v3.w, this.m_v1.w));
          default:
            b2Settings.b2Assert(false);
            return 0;
        }
      };
      b2Simplex.prototype.Solve2 = function() {
        var w1 = this.m_v1.w;
        var w2 = this.m_v2.w;
        var e12 = b2Math.SubtractVV(w2, w1);
        var d12_2 = -(w1.x * e12.x + w1.y * e12.y);
        if (d12_2 <= 0) {
          this.m_v1.a = 1;
          this.m_count = 1;
          return;
        }
        var d12_1 = w2.x * e12.x + w2.y * e12.y;
        if (d12_1 <= 0) {
          this.m_v2.a = 1;
          this.m_count = 1;
          this.m_v1.Set(this.m_v2);
          return;
        }
        var inv_d12 = 1 / (d12_1 + d12_2);
        this.m_v1.a = d12_1 * inv_d12;
        this.m_v2.a = d12_2 * inv_d12;
        this.m_count = 2;
      };
      b2Simplex.prototype.Solve3 = function() {
        var w1 = this.m_v1.w;
        var w2 = this.m_v2.w;
        var w3 = this.m_v3.w;
        var e12 = b2Math.SubtractVV(w2, w1);
        var w1e12 = b2Math.Dot(w1, e12);
        var w2e12 = b2Math.Dot(w2, e12);
        var d12_1 = w2e12;
        var d12_2 = -w1e12;
        var e13 = b2Math.SubtractVV(w3, w1);
        var w1e13 = b2Math.Dot(w1, e13);
        var w3e13 = b2Math.Dot(w3, e13);
        var d13_1 = w3e13;
        var d13_2 = -w1e13;
        var e23 = b2Math.SubtractVV(w3, w2);
        var w2e23 = b2Math.Dot(w2, e23);
        var w3e23 = b2Math.Dot(w3, e23);
        var d23_1 = w3e23;
        var d23_2 = -w2e23;
        var n123 = b2Math.CrossVV(e12, e13);
        var d123_1 = n123 * b2Math.CrossVV(w2, w3);
        var d123_2 = n123 * b2Math.CrossVV(w3, w1);
        var d123_3 = n123 * b2Math.CrossVV(w1, w2);
        if (d12_2 <= 0 && d13_2 <= 0) {
          this.m_v1.a = 1;
          this.m_count = 1;
          return;
        }
        if (d12_1 > 0 && d12_2 > 0 && d123_3 <= 0) {
          var inv_d12 = 1 / (d12_1 + d12_2);
          this.m_v1.a = d12_1 * inv_d12;
          this.m_v2.a = d12_2 * inv_d12;
          this.m_count = 2;
          return;
        }
        if (d13_1 > 0 && d13_2 > 0 && d123_2 <= 0) {
          var inv_d13 = 1 / (d13_1 + d13_2);
          this.m_v1.a = d13_1 * inv_d13;
          this.m_v3.a = d13_2 * inv_d13;
          this.m_count = 2;
          this.m_v2.Set(this.m_v3);
          return;
        }
        if (d12_1 <= 0 && d23_2 <= 0) {
          this.m_v2.a = 1;
          this.m_count = 1;
          this.m_v1.Set(this.m_v2);
          return;
        }
        if (d13_1 <= 0 && d23_1 <= 0) {
          this.m_v3.a = 1;
          this.m_count = 1;
          this.m_v1.Set(this.m_v3);
          return;
        }
        if (d23_1 > 0 && d23_2 > 0 && d123_1 <= 0) {
          var inv_d23 = 1 / (d23_1 + d23_2);
          this.m_v2.a = d23_1 * inv_d23;
          this.m_v3.a = d23_2 * inv_d23;
          this.m_count = 2;
          this.m_v1.Set(this.m_v3);
          return;
        }
        var inv_d123 = 1 / (d123_1 + d123_2 + d123_3);
        this.m_v1.a = d123_1 * inv_d123;
        this.m_v2.a = d123_2 * inv_d123;
        this.m_v3.a = d123_3 * inv_d123;
        this.m_count = 3;
      };
      b2SimplexCache.b2SimplexCache = function() {
        this.indexA = new Vector_a2j_Number(3);
        this.indexB = new Vector_a2j_Number(3);
      };
      b2SimplexVertex.b2SimplexVertex = function() {
      };
      b2SimplexVertex.prototype.Set = function(other) {
        this.wA.SetV(other.wA);
        this.wB.SetV(other.wB);
        this.w.SetV(other.w);
        this.a = other.a;
        this.indexA = other.indexA;
        this.indexB = other.indexB;
      };
      b2TimeOfImpact.b2TimeOfImpact = function() {
      };
      b2TimeOfImpact.TimeOfImpact = function(input) {
        ++b2TimeOfImpact.b2_toiCalls;
        var proxyA = input.proxyA;
        var proxyB = input.proxyB;
        var sweepA = input.sweepA;
        var sweepB = input.sweepB;
        b2Settings.b2Assert(sweepA.t0 == sweepB.t0);
        b2Settings.b2Assert(1 - sweepA.t0 > Number.MIN_VALUE);
        var radius = proxyA.m_radius + proxyB.m_radius;
        var tolerance = input.tolerance;
        var alpha = 0;
        var k_maxIterations = 1e3;
        var iter = 0;
        var target = 0;
        b2TimeOfImpact.s_cache.count = 0;
        b2TimeOfImpact.s_distanceInput.useRadii = false;
        for (; ; ) {
          sweepA.GetTransform(b2TimeOfImpact.s_xfA, alpha);
          sweepB.GetTransform(b2TimeOfImpact.s_xfB, alpha);
          b2TimeOfImpact.s_distanceInput.proxyA = proxyA;
          b2TimeOfImpact.s_distanceInput.proxyB = proxyB;
          b2TimeOfImpact.s_distanceInput.transformA = b2TimeOfImpact.s_xfA;
          b2TimeOfImpact.s_distanceInput.transformB = b2TimeOfImpact.s_xfB;
          b2Distance.Distance(b2TimeOfImpact.s_distanceOutput, b2TimeOfImpact.s_cache, b2TimeOfImpact.s_distanceInput);
          if (b2TimeOfImpact.s_distanceOutput.distance <= 0) {
            alpha = 1;
            break;
          }
          b2TimeOfImpact.s_fcn.Initialize(b2TimeOfImpact.s_cache, proxyA, b2TimeOfImpact.s_xfA, proxyB, b2TimeOfImpact.s_xfB);
          var separation = b2TimeOfImpact.s_fcn.Evaluate(b2TimeOfImpact.s_xfA, b2TimeOfImpact.s_xfB);
          if (separation <= 0) {
            alpha = 1;
            break;
          }
          if (iter == 0) {
            if (separation > radius) {
              target = b2Math.Max(radius - tolerance, 0.75 * radius);
            } else {
              target = b2Math.Max(separation - tolerance, 0.02 * radius);
            }
          }
          if (separation - target < 0.5 * tolerance) {
            if (iter == 0) {
              alpha = 1;
              break;
            }
            break;
          }
          var newAlpha = alpha;
          {
            var x1 = alpha;
            var x2 = 1;
            var f1 = separation;
            sweepA.GetTransform(b2TimeOfImpact.s_xfA, x2);
            sweepB.GetTransform(b2TimeOfImpact.s_xfB, x2);
            var f2 = b2TimeOfImpact.s_fcn.Evaluate(b2TimeOfImpact.s_xfA, b2TimeOfImpact.s_xfB);
            if (f2 >= target) {
              alpha = 1;
              break;
            }
            var rootIterCount = 0;
            for (; ; ) {
              var x = 0;
              if (rootIterCount & 1) {
                x = x1 + (target - f1) * (x2 - x1) / (f2 - f1);
              } else {
                x = 0.5 * (x1 + x2);
              }
              sweepA.GetTransform(b2TimeOfImpact.s_xfA, x);
              sweepB.GetTransform(b2TimeOfImpact.s_xfB, x);
              var f = b2TimeOfImpact.s_fcn.Evaluate(b2TimeOfImpact.s_xfA, b2TimeOfImpact.s_xfB);
              if (b2Math.Abs(f - target) < 0.025 * tolerance) {
                newAlpha = x;
                break;
              }
              if (f > target) {
                x1 = x;
                f1 = f;
              } else {
                x2 = x;
                f2 = f;
              }
              ++rootIterCount;
              ++b2TimeOfImpact.b2_toiRootIters;
              if (rootIterCount == 50) {
                break;
              }
            }
            b2TimeOfImpact.b2_toiMaxRootIters = b2Math.Max(b2TimeOfImpact.b2_toiMaxRootIters, rootIterCount);
          }
          if (newAlpha < (1 + 100 * Number.MIN_VALUE) * alpha) {
            break;
          }
          alpha = newAlpha;
          iter++;
          ++b2TimeOfImpact.b2_toiIters;
          if (iter == k_maxIterations) {
            break;
          }
        }
        b2TimeOfImpact.b2_toiMaxIters = b2Math.Max(b2TimeOfImpact.b2_toiMaxIters, iter);
        return alpha;
      };
      Box2D.postDefs.push(function() {
        Box2D.Collision.b2TimeOfImpact.b2_toiCalls = 0;
        Box2D.Collision.b2TimeOfImpact.b2_toiIters = 0;
        Box2D.Collision.b2TimeOfImpact.b2_toiMaxIters = 0;
        Box2D.Collision.b2TimeOfImpact.b2_toiRootIters = 0;
        Box2D.Collision.b2TimeOfImpact.b2_toiMaxRootIters = 0;
        Box2D.Collision.b2TimeOfImpact.s_cache = new b2SimplexCache();
        Box2D.Collision.b2TimeOfImpact.s_distanceInput = new b2DistanceInput();
        Box2D.Collision.b2TimeOfImpact.s_xfA = new b2Transform();
        Box2D.Collision.b2TimeOfImpact.s_xfB = new b2Transform();
        Box2D.Collision.b2TimeOfImpact.s_fcn = new b2SeparationFunction();
        Box2D.Collision.b2TimeOfImpact.s_distanceOutput = new b2DistanceOutput();
      });
      b2TOIInput.b2TOIInput = function() {
        this.proxyA = new b2DistanceProxy();
        this.proxyB = new b2DistanceProxy();
        this.sweepA = new b2Sweep();
        this.sweepB = new b2Sweep();
      };
      b2WorldManifold.b2WorldManifold = function() {
        this.m_normal = new b2Vec2();
      };
      b2WorldManifold.prototype.b2WorldManifold = function() {
        this.m_points = new Vector(b2Settings.b2_maxManifoldPoints);
        for (var i2 = 0; i2 < b2Settings.b2_maxManifoldPoints; i2++) {
          this.m_points[i2] = new b2Vec2();
        }
      };
      b2WorldManifold.prototype.Initialize = function(manifold, xfA, radiusA, xfB, radiusB) {
        if (radiusA === void 0) radiusA = 0;
        if (radiusB === void 0) radiusB = 0;
        if (manifold.m_pointCount == 0) {
          return;
        }
        var i2 = 0;
        var tVec;
        var tMat;
        var normalX = 0;
        var normalY = 0;
        var planePointX = 0;
        var planePointY = 0;
        var clipPointX = 0;
        var clipPointY = 0;
        switch (manifold.m_type) {
          case b2Manifold.e_circles:
            {
              tMat = xfA.R;
              tVec = manifold.m_localPoint;
              var pointAX = xfA.position.x + tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
              var pointAY = xfA.position.y + tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
              tMat = xfB.R;
              tVec = manifold.m_points[0].m_localPoint;
              var pointBX = xfB.position.x + tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
              var pointBY = xfB.position.y + tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
              var dX = pointBX - pointAX;
              var dY = pointBY - pointAY;
              var d2 = dX * dX + dY * dY;
              if (d2 > Number.MIN_VALUE * Number.MIN_VALUE) {
                var d = Math.sqrt(d2);
                this.m_normal.x = dX / d;
                this.m_normal.y = dY / d;
              } else {
                this.m_normal.x = 1;
                this.m_normal.y = 0;
              }
              var cAX = pointAX + radiusA * this.m_normal.x;
              var cAY = pointAY + radiusA * this.m_normal.y;
              var cBX = pointBX - radiusB * this.m_normal.x;
              var cBY = pointBY - radiusB * this.m_normal.y;
              this.m_points[0].x = 0.5 * (cAX + cBX);
              this.m_points[0].y = 0.5 * (cAY + cBY);
            }
            break;
          case b2Manifold.e_faceA:
            {
              tMat = xfA.R;
              tVec = manifold.m_localPlaneNormal;
              normalX = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
              normalY = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
              tMat = xfA.R;
              tVec = manifold.m_localPoint;
              planePointX = xfA.position.x + tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
              planePointY = xfA.position.y + tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
              this.m_normal.x = normalX;
              this.m_normal.y = normalY;
              for (i2 = 0; i2 < manifold.m_pointCount; i2++) {
                tMat = xfB.R;
                tVec = manifold.m_points[i2].m_localPoint;
                clipPointX = xfB.position.x + tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
                clipPointY = xfB.position.y + tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
                this.m_points[i2].x = clipPointX + 0.5 * (radiusA - (clipPointX - planePointX) * normalX - (clipPointY - planePointY) * normalY - radiusB) * normalX;
                this.m_points[i2].y = clipPointY + 0.5 * (radiusA - (clipPointX - planePointX) * normalX - (clipPointY - planePointY) * normalY - radiusB) * normalY;
              }
            }
            break;
          case b2Manifold.e_faceB:
            {
              tMat = xfB.R;
              tVec = manifold.m_localPlaneNormal;
              normalX = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
              normalY = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
              tMat = xfB.R;
              tVec = manifold.m_localPoint;
              planePointX = xfB.position.x + tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
              planePointY = xfB.position.y + tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
              this.m_normal.x = -normalX;
              this.m_normal.y = -normalY;
              for (i2 = 0; i2 < manifold.m_pointCount; i2++) {
                tMat = xfA.R;
                tVec = manifold.m_points[i2].m_localPoint;
                clipPointX = xfA.position.x + tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
                clipPointY = xfA.position.y + tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
                this.m_points[i2].x = clipPointX + 0.5 * (radiusB - (clipPointX - planePointX) * normalX - (clipPointY - planePointY) * normalY - radiusA) * normalX;
                this.m_points[i2].y = clipPointY + 0.5 * (radiusB - (clipPointX - planePointX) * normalX - (clipPointY - planePointY) * normalY - radiusA) * normalY;
              }
            }
            break;
        }
      };
      ClipVertex.ClipVertex = function() {
        this.v = new b2Vec2();
        this.id = new b2ContactID();
      };
      ClipVertex.prototype.Set = function(other) {
        this.v.SetV(other.v);
        this.id.Set(other.id);
      };
      Features.Features = function() {
      };
      Object.defineProperty(Features.prototype, "referenceEdge", {
        enumerable: false,
        configurable: true,
        get: function() {
          return this._referenceEdge;
        }
      });
      Object.defineProperty(Features.prototype, "referenceEdge", {
        enumerable: false,
        configurable: true,
        set: function(value) {
          if (value === void 0) value = 0;
          this._referenceEdge = value;
          this._m_id._key = this._m_id._key & 4294967040 | this._referenceEdge & 255;
        }
      });
      Object.defineProperty(Features.prototype, "incidentEdge", {
        enumerable: false,
        configurable: true,
        get: function() {
          return this._incidentEdge;
        }
      });
      Object.defineProperty(Features.prototype, "incidentEdge", {
        enumerable: false,
        configurable: true,
        set: function(value) {
          if (value === void 0) value = 0;
          this._incidentEdge = value;
          this._m_id._key = this._m_id._key & 4294902015 | this._incidentEdge << 8 & 65280;
        }
      });
      Object.defineProperty(Features.prototype, "incidentVertex", {
        enumerable: false,
        configurable: true,
        get: function() {
          return this._incidentVertex;
        }
      });
      Object.defineProperty(Features.prototype, "incidentVertex", {
        enumerable: false,
        configurable: true,
        set: function(value) {
          if (value === void 0) value = 0;
          this._incidentVertex = value;
          this._m_id._key = this._m_id._key & 4278255615 | this._incidentVertex << 16 & 16711680;
        }
      });
      Object.defineProperty(Features.prototype, "flip", {
        enumerable: false,
        configurable: true,
        get: function() {
          return this._flip;
        }
      });
      Object.defineProperty(Features.prototype, "flip", {
        enumerable: false,
        configurable: true,
        set: function(value) {
          if (value === void 0) value = 0;
          this._flip = value;
          this._m_id._key = this._m_id._key & 16777215 | this._flip << 24 & 4278190080;
        }
      });
    })();
    (function() {
      var b2Color = Box2D.Common.b2Color, b2internal = Box2D.Common.b2internal, b2Settings = Box2D.Common.b2Settings, b2CircleShape = Box2D.Collision.Shapes.b2CircleShape, b2EdgeChainDef = Box2D.Collision.Shapes.b2EdgeChainDef, b2EdgeShape = Box2D.Collision.Shapes.b2EdgeShape, b2MassData = Box2D.Collision.Shapes.b2MassData, b2PolygonShape = Box2D.Collision.Shapes.b2PolygonShape, b2Shape = Box2D.Collision.Shapes.b2Shape, b2Mat22 = Box2D.Common.Math.b2Mat22, b2Mat33 = Box2D.Common.Math.b2Mat33, b2Math = Box2D.Common.Math.b2Math, b2Sweep = Box2D.Common.Math.b2Sweep, b2Transform = Box2D.Common.Math.b2Transform, b2Vec2 = Box2D.Common.Math.b2Vec2, b2Vec3 = Box2D.Common.Math.b2Vec3, b2Body = Box2D.Dynamics.b2Body, b2BodyDef = Box2D.Dynamics.b2BodyDef, b2ContactFilter = Box2D.Dynamics.b2ContactFilter, b2ContactImpulse = Box2D.Dynamics.b2ContactImpulse, b2ContactListener = Box2D.Dynamics.b2ContactListener, b2ContactManager = Box2D.Dynamics.b2ContactManager, b2DebugDraw = Box2D.Dynamics.b2DebugDraw, b2DestructionListener = Box2D.Dynamics.b2DestructionListener, b2FilterData = Box2D.Dynamics.b2FilterData, b2Fixture = Box2D.Dynamics.b2Fixture, b2FixtureDef = Box2D.Dynamics.b2FixtureDef, b2Island = Box2D.Dynamics.b2Island, b2TimeStep = Box2D.Dynamics.b2TimeStep, b2World = Box2D.Dynamics.b2World, b2AABB = Box2D.Collision.b2AABB, b2Bound = Box2D.Collision.b2Bound, b2BoundValues = Box2D.Collision.b2BoundValues, b2Collision = Box2D.Collision.b2Collision, b2ContactID = Box2D.Collision.b2ContactID, b2ContactPoint = Box2D.Collision.b2ContactPoint, b2Distance = Box2D.Collision.b2Distance, b2DistanceInput = Box2D.Collision.b2DistanceInput, b2DistanceOutput = Box2D.Collision.b2DistanceOutput, b2DistanceProxy = Box2D.Collision.b2DistanceProxy, b2DynamicTree = Box2D.Collision.b2DynamicTree, b2DynamicTreeBroadPhase = Box2D.Collision.b2DynamicTreeBroadPhase, b2DynamicTreeNode = Box2D.Collision.b2DynamicTreeNode, b2DynamicTreePair = Box2D.Collision.b2DynamicTreePair, b2Manifold = Box2D.Collision.b2Manifold, b2ManifoldPoint = Box2D.Collision.b2ManifoldPoint, b2Point = Box2D.Collision.b2Point, b2RayCastInput = Box2D.Collision.b2RayCastInput, b2RayCastOutput = Box2D.Collision.b2RayCastOutput, b2Segment = Box2D.Collision.b2Segment, b2SeparationFunction = Box2D.Collision.b2SeparationFunction, b2Simplex = Box2D.Collision.b2Simplex, b2SimplexCache = Box2D.Collision.b2SimplexCache, b2SimplexVertex = Box2D.Collision.b2SimplexVertex, b2TimeOfImpact = Box2D.Collision.b2TimeOfImpact, b2TOIInput = Box2D.Collision.b2TOIInput, b2WorldManifold = Box2D.Collision.b2WorldManifold, ClipVertex = Box2D.Collision.ClipVertex, Features = Box2D.Collision.Features, IBroadPhase = Box2D.Collision.IBroadPhase;
      Box2D.inherit(b2CircleShape, Box2D.Collision.Shapes.b2Shape);
      b2CircleShape.prototype.__super = Box2D.Collision.Shapes.b2Shape.prototype;
      b2CircleShape.b2CircleShape = function() {
        Box2D.Collision.Shapes.b2Shape.b2Shape.apply(this, arguments);
        this.m_p = new b2Vec2();
      };
      b2CircleShape.prototype.Copy = function() {
        var s = new b2CircleShape();
        s.Set(this);
        return s;
      };
      b2CircleShape.prototype.Set = function(other) {
        this.__super.Set.call(this, other);
        if (Box2D.is(other, b2CircleShape)) {
          var other2 = other instanceof b2CircleShape ? other : null;
          this.m_p.SetV(other2.m_p);
        }
      };
      b2CircleShape.prototype.TestPoint = function(transform, p) {
        var tMat = transform.R;
        var dX = transform.position.x + (tMat.col1.x * this.m_p.x + tMat.col2.x * this.m_p.y);
        var dY = transform.position.y + (tMat.col1.y * this.m_p.x + tMat.col2.y * this.m_p.y);
        dX = p.x - dX;
        dY = p.y - dY;
        return dX * dX + dY * dY <= this.m_radius * this.m_radius;
      };
      b2CircleShape.prototype.RayCast = function(output, input, transform) {
        var tMat = transform.R;
        var positionX = transform.position.x + (tMat.col1.x * this.m_p.x + tMat.col2.x * this.m_p.y);
        var positionY = transform.position.y + (tMat.col1.y * this.m_p.x + tMat.col2.y * this.m_p.y);
        var sX = input.p1.x - positionX;
        var sY = input.p1.y - positionY;
        var b = sX * sX + sY * sY - this.m_radius * this.m_radius;
        var rX = input.p2.x - input.p1.x;
        var rY = input.p2.y - input.p1.y;
        var c = sX * rX + sY * rY;
        var rr = rX * rX + rY * rY;
        var sigma = c * c - rr * b;
        if (sigma < 0 || rr < Number.MIN_VALUE) {
          return false;
        }
        var a = -(c + Math.sqrt(sigma));
        if (0 <= a && a <= input.maxFraction * rr) {
          a /= rr;
          output.fraction = a;
          output.normal.x = sX + a * rX;
          output.normal.y = sY + a * rY;
          output.normal.Normalize();
          return true;
        }
        return false;
      };
      b2CircleShape.prototype.ComputeAABB = function(aabb, transform) {
        var tMat = transform.R;
        var pX = transform.position.x + (tMat.col1.x * this.m_p.x + tMat.col2.x * this.m_p.y);
        var pY = transform.position.y + (tMat.col1.y * this.m_p.x + tMat.col2.y * this.m_p.y);
        aabb.lowerBound.Set(pX - this.m_radius, pY - this.m_radius);
        aabb.upperBound.Set(pX + this.m_radius, pY + this.m_radius);
      };
      b2CircleShape.prototype.ComputeMass = function(massData, density) {
        if (density === void 0) density = 0;
        massData.mass = density * b2Settings.b2_pi * this.m_radius * this.m_radius;
        massData.center.SetV(this.m_p);
        massData.I = massData.mass * (0.5 * this.m_radius * this.m_radius + (this.m_p.x * this.m_p.x + this.m_p.y * this.m_p.y));
      };
      b2CircleShape.prototype.ComputeSubmergedArea = function(normal, offset, xf, c) {
        if (offset === void 0) offset = 0;
        var p = b2Math.MulX(xf, this.m_p);
        var l = -(b2Math.Dot(normal, p) - offset);
        if (l < -this.m_radius + Number.MIN_VALUE) {
          return 0;
        }
        if (l > this.m_radius) {
          c.SetV(p);
          return Math.PI * this.m_radius * this.m_radius;
        }
        var r2 = this.m_radius * this.m_radius;
        var l2 = l * l;
        var area = r2 * (Math.asin(l / this.m_radius) + Math.PI / 2) + l * Math.sqrt(r2 - l2);
        var com = -2 / 3 * Math.pow(r2 - l2, 1.5) / area;
        c.x = p.x + normal.x * com;
        c.y = p.y + normal.y * com;
        return area;
      };
      b2CircleShape.prototype.GetLocalPosition = function() {
        return this.m_p;
      };
      b2CircleShape.prototype.SetLocalPosition = function(position) {
        this.m_p.SetV(position);
      };
      b2CircleShape.prototype.GetRadius = function() {
        return this.m_radius;
      };
      b2CircleShape.prototype.SetRadius = function(radius) {
        if (radius === void 0) radius = 0;
        this.m_radius = radius;
      };
      b2CircleShape.prototype.b2CircleShape = function(radius) {
        if (radius === void 0) radius = 0;
        this.__super.b2Shape.call(this);
        this.m_type = b2Shape.e_circleShape;
        this.m_radius = radius;
      };
      b2EdgeChainDef.b2EdgeChainDef = function() {
      };
      b2EdgeChainDef.prototype.b2EdgeChainDef = function() {
        this.vertexCount = 0;
        this.isALoop = true;
        this.vertices = [];
      };
      Box2D.inherit(b2EdgeShape, Box2D.Collision.Shapes.b2Shape);
      b2EdgeShape.prototype.__super = Box2D.Collision.Shapes.b2Shape.prototype;
      b2EdgeShape.b2EdgeShape = function() {
        Box2D.Collision.Shapes.b2Shape.b2Shape.apply(this, arguments);
        this.s_supportVec = new b2Vec2();
        this.m_v1 = new b2Vec2();
        this.m_v2 = new b2Vec2();
        this.m_coreV1 = new b2Vec2();
        this.m_coreV2 = new b2Vec2();
        this.m_normal = new b2Vec2();
        this.m_direction = new b2Vec2();
        this.m_cornerDir1 = new b2Vec2();
        this.m_cornerDir2 = new b2Vec2();
      };
      b2EdgeShape.prototype.TestPoint = function(transform, p) {
        return false;
      };
      b2EdgeShape.prototype.RayCast = function(output, input, transform) {
        var tMat;
        var rX = input.p2.x - input.p1.x;
        var rY = input.p2.y - input.p1.y;
        tMat = transform.R;
        var v1X = transform.position.x + (tMat.col1.x * this.m_v1.x + tMat.col2.x * this.m_v1.y);
        var v1Y = transform.position.y + (tMat.col1.y * this.m_v1.x + tMat.col2.y * this.m_v1.y);
        var nX = transform.position.y + (tMat.col1.y * this.m_v2.x + tMat.col2.y * this.m_v2.y) - v1Y;
        var nY = -(transform.position.x + (tMat.col1.x * this.m_v2.x + tMat.col2.x * this.m_v2.y) - v1X);
        var k_slop = 100 * Number.MIN_VALUE;
        var denom = -(rX * nX + rY * nY);
        if (denom > k_slop) {
          var bX = input.p1.x - v1X;
          var bY = input.p1.y - v1Y;
          var a = bX * nX + bY * nY;
          if (0 <= a && a <= input.maxFraction * denom) {
            var mu2 = -rX * bY + rY * bX;
            if (-k_slop * denom <= mu2 && mu2 <= denom * (1 + k_slop)) {
              a /= denom;
              output.fraction = a;
              var nLen = Math.sqrt(nX * nX + nY * nY);
              output.normal.x = nX / nLen;
              output.normal.y = nY / nLen;
              return true;
            }
          }
        }
        return false;
      };
      b2EdgeShape.prototype.ComputeAABB = function(aabb, transform) {
        var tMat = transform.R;
        var v1X = transform.position.x + (tMat.col1.x * this.m_v1.x + tMat.col2.x * this.m_v1.y);
        var v1Y = transform.position.y + (tMat.col1.y * this.m_v1.x + tMat.col2.y * this.m_v1.y);
        var v2X = transform.position.x + (tMat.col1.x * this.m_v2.x + tMat.col2.x * this.m_v2.y);
        var v2Y = transform.position.y + (tMat.col1.y * this.m_v2.x + tMat.col2.y * this.m_v2.y);
        if (v1X < v2X) {
          aabb.lowerBound.x = v1X;
          aabb.upperBound.x = v2X;
        } else {
          aabb.lowerBound.x = v2X;
          aabb.upperBound.x = v1X;
        }
        if (v1Y < v2Y) {
          aabb.lowerBound.y = v1Y;
          aabb.upperBound.y = v2Y;
        } else {
          aabb.lowerBound.y = v2Y;
          aabb.upperBound.y = v1Y;
        }
      };
      b2EdgeShape.prototype.ComputeMass = function(massData, density) {
        if (density === void 0) density = 0;
        massData.mass = 0;
        massData.center.SetV(this.m_v1);
        massData.I = 0;
      };
      b2EdgeShape.prototype.ComputeSubmergedArea = function(normal, offset, xf, c) {
        if (offset === void 0) offset = 0;
        var v0 = new b2Vec2(normal.x * offset, normal.y * offset);
        var v1 = b2Math.MulX(xf, this.m_v1);
        var v2 = b2Math.MulX(xf, this.m_v2);
        var d1 = b2Math.Dot(normal, v1) - offset;
        var d2 = b2Math.Dot(normal, v2) - offset;
        if (d1 > 0) {
          if (d2 > 0) {
            return 0;
          } else {
            v1.x = -d2 / (d1 - d2) * v1.x + d1 / (d1 - d2) * v2.x;
            v1.y = -d2 / (d1 - d2) * v1.y + d1 / (d1 - d2) * v2.y;
          }
        } else {
          if (d2 > 0) {
            v2.x = -d2 / (d1 - d2) * v1.x + d1 / (d1 - d2) * v2.x;
            v2.y = -d2 / (d1 - d2) * v1.y + d1 / (d1 - d2) * v2.y;
          } else {
          }
        }
        c.x = (v0.x + v1.x + v2.x) / 3;
        c.y = (v0.y + v1.y + v2.y) / 3;
        return 0.5 * ((v1.x - v0.x) * (v2.y - v0.y) - (v1.y - v0.y) * (v2.x - v0.x));
      };
      b2EdgeShape.prototype.GetLength = function() {
        return this.m_length;
      };
      b2EdgeShape.prototype.GetVertex1 = function() {
        return this.m_v1;
      };
      b2EdgeShape.prototype.GetVertex2 = function() {
        return this.m_v2;
      };
      b2EdgeShape.prototype.GetCoreVertex1 = function() {
        return this.m_coreV1;
      };
      b2EdgeShape.prototype.GetCoreVertex2 = function() {
        return this.m_coreV2;
      };
      b2EdgeShape.prototype.GetNormalVector = function() {
        return this.m_normal;
      };
      b2EdgeShape.prototype.GetDirectionVector = function() {
        return this.m_direction;
      };
      b2EdgeShape.prototype.GetCorner1Vector = function() {
        return this.m_cornerDir1;
      };
      b2EdgeShape.prototype.GetCorner2Vector = function() {
        return this.m_cornerDir2;
      };
      b2EdgeShape.prototype.Corner1IsConvex = function() {
        return this.m_cornerConvex1;
      };
      b2EdgeShape.prototype.Corner2IsConvex = function() {
        return this.m_cornerConvex2;
      };
      b2EdgeShape.prototype.GetFirstVertex = function(xf) {
        var tMat = xf.R;
        return new b2Vec2(xf.position.x + (tMat.col1.x * this.m_coreV1.x + tMat.col2.x * this.m_coreV1.y), xf.position.y + (tMat.col1.y * this.m_coreV1.x + tMat.col2.y * this.m_coreV1.y));
      };
      b2EdgeShape.prototype.GetNextEdge = function() {
        return this.m_nextEdge;
      };
      b2EdgeShape.prototype.GetPrevEdge = function() {
        return this.m_prevEdge;
      };
      b2EdgeShape.prototype.Support = function(xf, dX, dY) {
        if (dX === void 0) dX = 0;
        if (dY === void 0) dY = 0;
        var tMat = xf.R;
        var v1X = xf.position.x + (tMat.col1.x * this.m_coreV1.x + tMat.col2.x * this.m_coreV1.y);
        var v1Y = xf.position.y + (tMat.col1.y * this.m_coreV1.x + tMat.col2.y * this.m_coreV1.y);
        var v2X = xf.position.x + (tMat.col1.x * this.m_coreV2.x + tMat.col2.x * this.m_coreV2.y);
        var v2Y = xf.position.y + (tMat.col1.y * this.m_coreV2.x + tMat.col2.y * this.m_coreV2.y);
        if (v1X * dX + v1Y * dY > v2X * dX + v2Y * dY) {
          this.s_supportVec.x = v1X;
          this.s_supportVec.y = v1Y;
        } else {
          this.s_supportVec.x = v2X;
          this.s_supportVec.y = v2Y;
        }
        return this.s_supportVec;
      };
      b2EdgeShape.prototype.b2EdgeShape = function(v1, v2) {
        this.__super.b2Shape.call(this);
        this.m_type = b2Shape.e_edgeShape;
        this.m_prevEdge = null;
        this.m_nextEdge = null;
        this.m_v1 = v1;
        this.m_v2 = v2;
        this.m_direction.Set(this.m_v2.x - this.m_v1.x, this.m_v2.y - this.m_v1.y);
        this.m_length = this.m_direction.Normalize();
        this.m_normal.Set(this.m_direction.y, -this.m_direction.x);
        this.m_coreV1.Set(-b2Settings.b2_toiSlop * (this.m_normal.x - this.m_direction.x) + this.m_v1.x, -b2Settings.b2_toiSlop * (this.m_normal.y - this.m_direction.y) + this.m_v1.y);
        this.m_coreV2.Set(-b2Settings.b2_toiSlop * (this.m_normal.x + this.m_direction.x) + this.m_v2.x, -b2Settings.b2_toiSlop * (this.m_normal.y + this.m_direction.y) + this.m_v2.y);
        this.m_cornerDir1 = this.m_normal;
        this.m_cornerDir2.Set(-this.m_normal.x, -this.m_normal.y);
      };
      b2EdgeShape.prototype.SetPrevEdge = function(edge, core, cornerDir, convex) {
        this.m_prevEdge = edge;
        this.m_coreV1 = core;
        this.m_cornerDir1 = cornerDir;
        this.m_cornerConvex1 = convex;
      };
      b2EdgeShape.prototype.SetNextEdge = function(edge, core, cornerDir, convex) {
        this.m_nextEdge = edge;
        this.m_coreV2 = core;
        this.m_cornerDir2 = cornerDir;
        this.m_cornerConvex2 = convex;
      };
      b2MassData.b2MassData = function() {
        this.mass = 0;
        this.center = new b2Vec2(0, 0);
        this.I = 0;
      };
      Box2D.inherit(b2PolygonShape, Box2D.Collision.Shapes.b2Shape);
      b2PolygonShape.prototype.__super = Box2D.Collision.Shapes.b2Shape.prototype;
      b2PolygonShape.b2PolygonShape = function() {
        Box2D.Collision.Shapes.b2Shape.b2Shape.apply(this, arguments);
      };
      b2PolygonShape.prototype.Copy = function() {
        var s = new b2PolygonShape();
        s.Set(this);
        return s;
      };
      b2PolygonShape.prototype.Set = function(other) {
        this.__super.Set.call(this, other);
        if (Box2D.is(other, b2PolygonShape)) {
          var other2 = other instanceof b2PolygonShape ? other : null;
          this.m_centroid.SetV(other2.m_centroid);
          this.m_vertexCount = other2.m_vertexCount;
          this.Reserve(this.m_vertexCount);
          for (var i2 = 0; i2 < this.m_vertexCount; i2++) {
            this.m_vertices[i2].SetV(other2.m_vertices[i2]);
            this.m_normals[i2].SetV(other2.m_normals[i2]);
          }
        }
      };
      b2PolygonShape.prototype.SetAsArray = function(vertices, vertexCount) {
        if (vertexCount === void 0) vertexCount = 0;
        var v = new Vector();
        var i2 = 0, tVec;
        for (i2 = 0; i2 < vertices.length; ++i2) {
          tVec = vertices[i2];
          v.push(tVec);
        }
        this.SetAsVector(v, vertexCount);
      };
      b2PolygonShape.AsArray = function(vertices, vertexCount) {
        if (vertexCount === void 0) vertexCount = 0;
        var polygonShape = new b2PolygonShape();
        polygonShape.SetAsArray(vertices, vertexCount);
        return polygonShape;
      };
      b2PolygonShape.prototype.SetAsVector = function(vertices, vertexCount) {
        if (vertexCount === void 0) vertexCount = 0;
        if (vertexCount == 0) vertexCount = vertices.length;
        b2Settings.b2Assert(2 <= vertexCount);
        this.m_vertexCount = vertexCount;
        this.Reserve(vertexCount);
        var i2 = 0;
        for (i2 = 0; i2 < this.m_vertexCount; i2++) {
          this.m_vertices[i2].SetV(vertices[i2]);
        }
        for (i2 = 0; i2 < this.m_vertexCount; ++i2) {
          var i1 = parseInt(i2);
          var i22 = parseInt(i2 + 1 < this.m_vertexCount ? i2 + 1 : 0);
          var edge = b2Math.SubtractVV(this.m_vertices[i22], this.m_vertices[i1]);
          b2Settings.b2Assert(edge.LengthSquared() > Number.MIN_VALUE);
          this.m_normals[i2].SetV(b2Math.CrossVF(edge, 1));
          this.m_normals[i2].Normalize();
        }
        this.m_centroid = b2PolygonShape.ComputeCentroid(this.m_vertices, this.m_vertexCount);
      };
      b2PolygonShape.AsVector = function(vertices, vertexCount) {
        if (vertexCount === void 0) vertexCount = 0;
        var polygonShape = new b2PolygonShape();
        polygonShape.SetAsVector(vertices, vertexCount);
        return polygonShape;
      };
      b2PolygonShape.prototype.SetAsBox = function(hx, hy) {
        if (hx === void 0) hx = 0;
        if (hy === void 0) hy = 0;
        this.m_vertexCount = 4;
        this.Reserve(4);
        this.m_vertices[0].Set(-hx, -hy);
        this.m_vertices[1].Set(hx, -hy);
        this.m_vertices[2].Set(hx, hy);
        this.m_vertices[3].Set(-hx, hy);
        this.m_normals[0].Set(0, -1);
        this.m_normals[1].Set(1, 0);
        this.m_normals[2].Set(0, 1);
        this.m_normals[3].Set(-1, 0);
        this.m_centroid.SetZero();
      };
      b2PolygonShape.AsBox = function(hx, hy) {
        if (hx === void 0) hx = 0;
        if (hy === void 0) hy = 0;
        var polygonShape = new b2PolygonShape();
        polygonShape.SetAsBox(hx, hy);
        return polygonShape;
      };
      b2PolygonShape.prototype.SetAsOrientedBox = function(hx, hy, center, angle) {
        if (hx === void 0) hx = 0;
        if (hy === void 0) hy = 0;
        if (center === void 0) center = null;
        if (angle === void 0) angle = 0;
        this.m_vertexCount = 4;
        this.Reserve(4);
        this.m_vertices[0].Set(-hx, -hy);
        this.m_vertices[1].Set(hx, -hy);
        this.m_vertices[2].Set(hx, hy);
        this.m_vertices[3].Set(-hx, hy);
        this.m_normals[0].Set(0, -1);
        this.m_normals[1].Set(1, 0);
        this.m_normals[2].Set(0, 1);
        this.m_normals[3].Set(-1, 0);
        this.m_centroid = center;
        var xf = new b2Transform();
        xf.position = center;
        xf.R.Set(angle);
        for (var i2 = 0; i2 < this.m_vertexCount; ++i2) {
          this.m_vertices[i2] = b2Math.MulX(xf, this.m_vertices[i2]);
          this.m_normals[i2] = b2Math.MulMV(xf.R, this.m_normals[i2]);
        }
      };
      b2PolygonShape.AsOrientedBox = function(hx, hy, center, angle) {
        if (hx === void 0) hx = 0;
        if (hy === void 0) hy = 0;
        if (center === void 0) center = null;
        if (angle === void 0) angle = 0;
        var polygonShape = new b2PolygonShape();
        polygonShape.SetAsOrientedBox(hx, hy, center, angle);
        return polygonShape;
      };
      b2PolygonShape.prototype.SetAsEdge = function(v1, v2) {
        this.m_vertexCount = 2;
        this.Reserve(2);
        this.m_vertices[0].SetV(v1);
        this.m_vertices[1].SetV(v2);
        this.m_centroid.x = 0.5 * (v1.x + v2.x);
        this.m_centroid.y = 0.5 * (v1.y + v2.y);
        this.m_normals[0] = b2Math.CrossVF(b2Math.SubtractVV(v2, v1), 1);
        this.m_normals[0].Normalize();
        this.m_normals[1].x = -this.m_normals[0].x;
        this.m_normals[1].y = -this.m_normals[0].y;
      };
      b2PolygonShape.AsEdge = function(v1, v2) {
        var polygonShape = new b2PolygonShape();
        polygonShape.SetAsEdge(v1, v2);
        return polygonShape;
      };
      b2PolygonShape.prototype.TestPoint = function(xf, p) {
        var tVec;
        var tMat = xf.R;
        var tX = p.x - xf.position.x;
        var tY = p.y - xf.position.y;
        var pLocalX = tX * tMat.col1.x + tY * tMat.col1.y;
        var pLocalY = tX * tMat.col2.x + tY * tMat.col2.y;
        for (var i2 = 0; i2 < this.m_vertexCount; ++i2) {
          tVec = this.m_vertices[i2];
          tX = pLocalX - tVec.x;
          tY = pLocalY - tVec.y;
          tVec = this.m_normals[i2];
          var dot = tVec.x * tX + tVec.y * tY;
          if (dot > 0) {
            return false;
          }
        }
        return true;
      };
      b2PolygonShape.prototype.RayCast = function(output, input, transform) {
        var lower = 0;
        var upper = input.maxFraction;
        var tX = 0;
        var tY = 0;
        var tMat;
        var tVec;
        tX = input.p1.x - transform.position.x;
        tY = input.p1.y - transform.position.y;
        tMat = transform.R;
        var p1X = tX * tMat.col1.x + tY * tMat.col1.y;
        var p1Y = tX * tMat.col2.x + tY * tMat.col2.y;
        tX = input.p2.x - transform.position.x;
        tY = input.p2.y - transform.position.y;
        tMat = transform.R;
        var p2X = tX * tMat.col1.x + tY * tMat.col1.y;
        var p2Y = tX * tMat.col2.x + tY * tMat.col2.y;
        var dX = p2X - p1X;
        var dY = p2Y - p1Y;
        var index = parseInt(-1);
        for (var i2 = 0; i2 < this.m_vertexCount; ++i2) {
          tVec = this.m_vertices[i2];
          tX = tVec.x - p1X;
          tY = tVec.y - p1Y;
          tVec = this.m_normals[i2];
          var numerator = tVec.x * tX + tVec.y * tY;
          var denominator = tVec.x * dX + tVec.y * dY;
          if (denominator == 0) {
            if (numerator < 0) {
              return false;
            }
          } else {
            if (denominator < 0 && numerator < lower * denominator) {
              lower = numerator / denominator;
              index = i2;
            } else if (denominator > 0 && numerator < upper * denominator) {
              upper = numerator / denominator;
            }
          }
          if (upper < lower - Number.MIN_VALUE) {
            return false;
          }
        }
        if (index >= 0) {
          output.fraction = lower;
          tMat = transform.R;
          tVec = this.m_normals[index];
          output.normal.x = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
          output.normal.y = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
          return true;
        }
        return false;
      };
      b2PolygonShape.prototype.ComputeAABB = function(aabb, xf) {
        var tMat = xf.R;
        var tVec = this.m_vertices[0];
        var lowerX = xf.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
        var lowerY = xf.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
        var upperX = lowerX;
        var upperY = lowerY;
        for (var i2 = 1; i2 < this.m_vertexCount; ++i2) {
          tVec = this.m_vertices[i2];
          var vX = xf.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
          var vY = xf.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
          lowerX = lowerX < vX ? lowerX : vX;
          lowerY = lowerY < vY ? lowerY : vY;
          upperX = upperX > vX ? upperX : vX;
          upperY = upperY > vY ? upperY : vY;
        }
        aabb.lowerBound.x = lowerX - this.m_radius;
        aabb.lowerBound.y = lowerY - this.m_radius;
        aabb.upperBound.x = upperX + this.m_radius;
        aabb.upperBound.y = upperY + this.m_radius;
      };
      b2PolygonShape.prototype.ComputeMass = function(massData, density) {
        if (density === void 0) density = 0;
        if (this.m_vertexCount == 2) {
          massData.center.x = 0.5 * (this.m_vertices[0].x + this.m_vertices[1].x);
          massData.center.y = 0.5 * (this.m_vertices[0].y + this.m_vertices[1].y);
          massData.mass = 0;
          massData.I = 0;
          return;
        }
        var centerX = 0;
        var centerY = 0;
        var area = 0;
        var I = 0;
        var p1X = 0;
        var p1Y = 0;
        var k_inv3 = 1 / 3;
        for (var i2 = 0; i2 < this.m_vertexCount; ++i2) {
          var p2 = this.m_vertices[i2];
          var p3 = i2 + 1 < this.m_vertexCount ? this.m_vertices[parseInt(i2 + 1)] : this.m_vertices[0];
          var e1X = p2.x - p1X;
          var e1Y = p2.y - p1Y;
          var e2X = p3.x - p1X;
          var e2Y = p3.y - p1Y;
          var D = e1X * e2Y - e1Y * e2X;
          var triangleArea = 0.5 * D;
          area += triangleArea;
          centerX += triangleArea * k_inv3 * (p1X + p2.x + p3.x);
          centerY += triangleArea * k_inv3 * (p1Y + p2.y + p3.y);
          var px = p1X;
          var py = p1Y;
          var ex1 = e1X;
          var ey1 = e1Y;
          var ex2 = e2X;
          var ey2 = e2Y;
          var intx2 = k_inv3 * (0.25 * (ex1 * ex1 + ex2 * ex1 + ex2 * ex2) + (px * ex1 + px * ex2)) + 0.5 * px * px;
          var inty2 = k_inv3 * (0.25 * (ey1 * ey1 + ey2 * ey1 + ey2 * ey2) + (py * ey1 + py * ey2)) + 0.5 * py * py;
          I += D * (intx2 + inty2);
        }
        massData.mass = density * area;
        centerX *= 1 / area;
        centerY *= 1 / area;
        massData.center.Set(centerX, centerY);
        massData.I = density * I;
      };
      b2PolygonShape.prototype.ComputeSubmergedArea = function(normal, offset, xf, c) {
        if (offset === void 0) offset = 0;
        var normalL = b2Math.MulTMV(xf.R, normal);
        var offsetL = offset - b2Math.Dot(normal, xf.position);
        var depths = new Vector_a2j_Number();
        var diveCount = 0;
        var intoIndex = parseInt(-1);
        var outoIndex = parseInt(-1);
        var lastSubmerged = false;
        var i2 = 0;
        for (i2 = 0; i2 < this.m_vertexCount; ++i2) {
          depths[i2] = b2Math.Dot(normalL, this.m_vertices[i2]) - offsetL;
          var isSubmerged = depths[i2] < -Number.MIN_VALUE;
          if (i2 > 0) {
            if (isSubmerged) {
              if (!lastSubmerged) {
                intoIndex = i2 - 1;
                diveCount++;
              }
            } else {
              if (lastSubmerged) {
                outoIndex = i2 - 1;
                diveCount++;
              }
            }
          }
          lastSubmerged = isSubmerged;
        }
        switch (diveCount) {
          case 0:
            if (lastSubmerged) {
              var md = new b2MassData();
              this.ComputeMass(md, 1);
              c.SetV(b2Math.MulX(xf, md.center));
              return md.mass;
            } else {
              return 0;
            }
            break;
          case 1:
            if (intoIndex == -1) {
              intoIndex = this.m_vertexCount - 1;
            } else {
              outoIndex = this.m_vertexCount - 1;
            }
            break;
        }
        var intoIndex2 = parseInt((intoIndex + 1) % this.m_vertexCount);
        var outoIndex2 = parseInt((outoIndex + 1) % this.m_vertexCount);
        var intoLamdda = (0 - depths[intoIndex]) / (depths[intoIndex2] - depths[intoIndex]);
        var outoLamdda = (0 - depths[outoIndex]) / (depths[outoIndex2] - depths[outoIndex]);
        var intoVec = new b2Vec2(this.m_vertices[intoIndex].x * (1 - intoLamdda) + this.m_vertices[intoIndex2].x * intoLamdda, this.m_vertices[intoIndex].y * (1 - intoLamdda) + this.m_vertices[intoIndex2].y * intoLamdda);
        var outoVec = new b2Vec2(this.m_vertices[outoIndex].x * (1 - outoLamdda) + this.m_vertices[outoIndex2].x * outoLamdda, this.m_vertices[outoIndex].y * (1 - outoLamdda) + this.m_vertices[outoIndex2].y * outoLamdda);
        var area = 0;
        var center = new b2Vec2();
        var p2 = this.m_vertices[intoIndex2];
        var p3;
        i2 = intoIndex2;
        while (i2 != outoIndex2) {
          i2 = (i2 + 1) % this.m_vertexCount;
          if (i2 == outoIndex2) p3 = outoVec;
          else p3 = this.m_vertices[i2];
          var triangleArea = 0.5 * ((p2.x - intoVec.x) * (p3.y - intoVec.y) - (p2.y - intoVec.y) * (p3.x - intoVec.x));
          area += triangleArea;
          center.x += triangleArea * (intoVec.x + p2.x + p3.x) / 3;
          center.y += triangleArea * (intoVec.y + p2.y + p3.y) / 3;
          p2 = p3;
        }
        center.Multiply(1 / area);
        c.SetV(b2Math.MulX(xf, center));
        return area;
      };
      b2PolygonShape.prototype.GetVertexCount = function() {
        return this.m_vertexCount;
      };
      b2PolygonShape.prototype.GetVertices = function() {
        return this.m_vertices;
      };
      b2PolygonShape.prototype.GetNormals = function() {
        return this.m_normals;
      };
      b2PolygonShape.prototype.GetSupport = function(d) {
        var bestIndex = 0;
        var bestValue = this.m_vertices[0].x * d.x + this.m_vertices[0].y * d.y;
        for (var i2 = 1; i2 < this.m_vertexCount; ++i2) {
          var value = this.m_vertices[i2].x * d.x + this.m_vertices[i2].y * d.y;
          if (value > bestValue) {
            bestIndex = i2;
            bestValue = value;
          }
        }
        return bestIndex;
      };
      b2PolygonShape.prototype.GetSupportVertex = function(d) {
        var bestIndex = 0;
        var bestValue = this.m_vertices[0].x * d.x + this.m_vertices[0].y * d.y;
        for (var i2 = 1; i2 < this.m_vertexCount; ++i2) {
          var value = this.m_vertices[i2].x * d.x + this.m_vertices[i2].y * d.y;
          if (value > bestValue) {
            bestIndex = i2;
            bestValue = value;
          }
        }
        return this.m_vertices[bestIndex];
      };
      b2PolygonShape.prototype.Validate = function() {
        return false;
      };
      b2PolygonShape.prototype.b2PolygonShape = function() {
        this.__super.b2Shape.call(this);
        this.m_type = b2Shape.e_polygonShape;
        this.m_centroid = new b2Vec2();
        this.m_vertices = new Vector();
        this.m_normals = new Vector();
      };
      b2PolygonShape.prototype.Reserve = function(count) {
        if (count === void 0) count = 0;
        for (var i2 = parseInt(this.m_vertices.length); i2 < count; i2++) {
          this.m_vertices[i2] = new b2Vec2();
          this.m_normals[i2] = new b2Vec2();
        }
      };
      b2PolygonShape.ComputeCentroid = function(vs, count) {
        if (count === void 0) count = 0;
        var c = new b2Vec2();
        var area = 0;
        var p1X = 0;
        var p1Y = 0;
        var inv3 = 1 / 3;
        for (var i2 = 0; i2 < count; ++i2) {
          var p2 = vs[i2];
          var p3 = i2 + 1 < count ? vs[parseInt(i2 + 1)] : vs[0];
          var e1X = p2.x - p1X;
          var e1Y = p2.y - p1Y;
          var e2X = p3.x - p1X;
          var e2Y = p3.y - p1Y;
          var D = e1X * e2Y - e1Y * e2X;
          var triangleArea = 0.5 * D;
          area += triangleArea;
          c.x += triangleArea * inv3 * (p1X + p2.x + p3.x);
          c.y += triangleArea * inv3 * (p1Y + p2.y + p3.y);
        }
        c.x *= 1 / area;
        c.y *= 1 / area;
        return c;
      };
      b2PolygonShape.ComputeOBB = function(obb, vs, count) {
        if (count === void 0) count = 0;
        var i2 = 0;
        var p = new Vector(count + 1);
        for (i2 = 0; i2 < count; ++i2) {
          p[i2] = vs[i2];
        }
        p[count] = p[0];
        var minArea = Number.MAX_VALUE;
        for (i2 = 1; i2 <= count; ++i2) {
          var root = p[parseInt(i2 - 1)];
          var uxX = p[i2].x - root.x;
          var uxY = p[i2].y - root.y;
          var length = Math.sqrt(uxX * uxX + uxY * uxY);
          uxX /= length;
          uxY /= length;
          var uyX = -uxY;
          var uyY = uxX;
          var lowerX = Number.MAX_VALUE;
          var lowerY = Number.MAX_VALUE;
          var upperX = -Number.MAX_VALUE;
          var upperY = -Number.MAX_VALUE;
          for (var j = 0; j < count; ++j) {
            var dX = p[j].x - root.x;
            var dY = p[j].y - root.y;
            var rX = uxX * dX + uxY * dY;
            var rY = uyX * dX + uyY * dY;
            if (rX < lowerX) lowerX = rX;
            if (rY < lowerY) lowerY = rY;
            if (rX > upperX) upperX = rX;
            if (rY > upperY) upperY = rY;
          }
          var area = (upperX - lowerX) * (upperY - lowerY);
          if (area < 0.95 * minArea) {
            minArea = area;
            obb.R.col1.x = uxX;
            obb.R.col1.y = uxY;
            obb.R.col2.x = uyX;
            obb.R.col2.y = uyY;
            var centerX = 0.5 * (lowerX + upperX);
            var centerY = 0.5 * (lowerY + upperY);
            var tMat = obb.R;
            obb.center.x = root.x + (tMat.col1.x * centerX + tMat.col2.x * centerY);
            obb.center.y = root.y + (tMat.col1.y * centerX + tMat.col2.y * centerY);
            obb.extents.x = 0.5 * (upperX - lowerX);
            obb.extents.y = 0.5 * (upperY - lowerY);
          }
        }
      };
      Box2D.postDefs.push(function() {
        Box2D.Collision.Shapes.b2PolygonShape.s_mat = new b2Mat22();
      });
      b2Shape.b2Shape = function() {
      };
      b2Shape.prototype.Copy = function() {
        return null;
      };
      b2Shape.prototype.Set = function(other) {
        this.m_radius = other.m_radius;
      };
      b2Shape.prototype.GetType = function() {
        return this.m_type;
      };
      b2Shape.prototype.TestPoint = function(xf, p) {
        return false;
      };
      b2Shape.prototype.RayCast = function(output, input, transform) {
        return false;
      };
      b2Shape.prototype.ComputeAABB = function(aabb, xf) {
      };
      b2Shape.prototype.ComputeMass = function(massData, density) {
        if (density === void 0) density = 0;
      };
      b2Shape.prototype.ComputeSubmergedArea = function(normal, offset, xf, c) {
        if (offset === void 0) offset = 0;
        return 0;
      };
      b2Shape.TestOverlap = function(shape1, transform1, shape2, transform2) {
        var input = new b2DistanceInput();
        input.proxyA = new b2DistanceProxy();
        input.proxyA.Set(shape1);
        input.proxyB = new b2DistanceProxy();
        input.proxyB.Set(shape2);
        input.transformA = transform1;
        input.transformB = transform2;
        input.useRadii = true;
        var simplexCache = new b2SimplexCache();
        simplexCache.count = 0;
        var output = new b2DistanceOutput();
        b2Distance.Distance(output, simplexCache, input);
        return output.distance < 10 * Number.MIN_VALUE;
      };
      b2Shape.prototype.b2Shape = function() {
        this.m_type = b2Shape.e_unknownShape;
        this.m_radius = b2Settings.b2_linearSlop;
      };
      Box2D.postDefs.push(function() {
        Box2D.Collision.Shapes.b2Shape.e_unknownShape = parseInt(-1);
        Box2D.Collision.Shapes.b2Shape.e_circleShape = 0;
        Box2D.Collision.Shapes.b2Shape.e_polygonShape = 1;
        Box2D.Collision.Shapes.b2Shape.e_edgeShape = 2;
        Box2D.Collision.Shapes.b2Shape.e_shapeTypeCount = 3;
        Box2D.Collision.Shapes.b2Shape.e_hitCollide = 1;
        Box2D.Collision.Shapes.b2Shape.e_missCollide = 0;
        Box2D.Collision.Shapes.b2Shape.e_startsInsideCollide = parseInt(-1);
      });
    })();
    (function() {
      var b2Color = Box2D.Common.b2Color, b2internal = Box2D.Common.b2internal, b2Settings = Box2D.Common.b2Settings, b2Mat22 = Box2D.Common.Math.b2Mat22, b2Mat33 = Box2D.Common.Math.b2Mat33, b2Math = Box2D.Common.Math.b2Math, b2Sweep = Box2D.Common.Math.b2Sweep, b2Transform = Box2D.Common.Math.b2Transform, b2Vec2 = Box2D.Common.Math.b2Vec2, b2Vec3 = Box2D.Common.Math.b2Vec3;
      b2Color.b2Color = function() {
        this._r = 0;
        this._g = 0;
        this._b = 0;
      };
      b2Color.prototype.b2Color = function(rr, gg, bb) {
        if (rr === void 0) rr = 0;
        if (gg === void 0) gg = 0;
        if (bb === void 0) bb = 0;
        this._r = Box2D.parseUInt(255 * b2Math.Clamp(rr, 0, 1));
        this._g = Box2D.parseUInt(255 * b2Math.Clamp(gg, 0, 1));
        this._b = Box2D.parseUInt(255 * b2Math.Clamp(bb, 0, 1));
      };
      b2Color.prototype.Set = function(rr, gg, bb) {
        if (rr === void 0) rr = 0;
        if (gg === void 0) gg = 0;
        if (bb === void 0) bb = 0;
        this._r = Box2D.parseUInt(255 * b2Math.Clamp(rr, 0, 1));
        this._g = Box2D.parseUInt(255 * b2Math.Clamp(gg, 0, 1));
        this._b = Box2D.parseUInt(255 * b2Math.Clamp(bb, 0, 1));
      };
      Object.defineProperty(b2Color.prototype, "r", {
        enumerable: false,
        configurable: true,
        set: function(rr) {
          if (rr === void 0) rr = 0;
          this._r = Box2D.parseUInt(255 * b2Math.Clamp(rr, 0, 1));
        }
      });
      Object.defineProperty(b2Color.prototype, "g", {
        enumerable: false,
        configurable: true,
        set: function(gg) {
          if (gg === void 0) gg = 0;
          this._g = Box2D.parseUInt(255 * b2Math.Clamp(gg, 0, 1));
        }
      });
      Object.defineProperty(b2Color.prototype, "b", {
        enumerable: false,
        configurable: true,
        set: function(bb) {
          if (bb === void 0) bb = 0;
          this._b = Box2D.parseUInt(255 * b2Math.Clamp(bb, 0, 1));
        }
      });
      Object.defineProperty(b2Color.prototype, "color", {
        enumerable: false,
        configurable: true,
        get: function() {
          return this._r << 16 | this._g << 8 | this._b;
        }
      });
      b2Settings.b2Settings = function() {
      };
      b2Settings.b2MixFriction = function(friction1, friction2) {
        if (friction1 === void 0) friction1 = 0;
        if (friction2 === void 0) friction2 = 0;
        if (friction1 == 1337e-6) {
          if (friction2 < 0) {
            return Math.abs(friction2 / 2);
          } else {
            return 0;
          }
        } else if (friction2 == 1337e-6) {
          if (friction1 < 0) {
            return Math.abs(friction1 / 2);
          } else {
            return 0;
          }
        } else {
          friction1 = Math.abs(friction1);
          friction2 = Math.abs(friction2);
        }
        return Math.sqrt(friction1 * friction2);
      };
      b2Settings.b2MixRestitution = function(restitution1, restitution2) {
        if (restitution1 === void 0) restitution1 = 0;
        if (restitution2 === void 0) restitution2 = 0;
        if (restitution1 < 0 || restitution2 < 0) {
          return Math.max(0, restitution2 + restitution1);
        } else {
          return restitution1 > restitution2 ? restitution1 : restitution2;
        }
      };
      b2Settings.b2Assert = function(a) {
        if (!a) {
          throw "Assertion Failed";
        }
      };
      Box2D.postDefs.push(function() {
        Box2D.Common.b2Settings.VERSION = "2.1alpha";
        Box2D.Common.b2Settings.USHRT_MAX = 65535;
        Box2D.Common.b2Settings.b2_pi = Math.PI;
        Box2D.Common.b2Settings.b2_maxManifoldPoints = 2;
        Box2D.Common.b2Settings.b2_aabbExtension = 0.1;
        Box2D.Common.b2Settings.b2_aabbMultiplier = 2;
        Box2D.Common.b2Settings.b2_polygonRadius = 2 * b2Settings.b2_linearSlop;
        Box2D.Common.b2Settings.b2_linearSlop = 5e-3;
        Box2D.Common.b2Settings.b2_angularSlop = 2 / 180 * b2Settings.b2_pi;
        Box2D.Common.b2Settings.b2_toiSlop = 8 * b2Settings.b2_linearSlop;
        Box2D.Common.b2Settings.b2_maxTOIContactsPerIsland = 32;
        Box2D.Common.b2Settings.b2_maxTOIJointsPerIsland = 32;
        Box2D.Common.b2Settings.b2_velocityThreshold = 1e-4;
        Box2D.Common.b2Settings.b2_maxLinearCorrection = 0.2;
        Box2D.Common.b2Settings.b2_maxAngularCorrection = 8 / 180 * b2Settings.b2_pi;
        Box2D.Common.b2Settings.b2_maxTranslation = 2;
        Box2D.Common.b2Settings.b2_maxTranslationSquared = b2Settings.b2_maxTranslation * b2Settings.b2_maxTranslation;
        Box2D.Common.b2Settings.b2_maxRotation = 0.5 * b2Settings.b2_pi;
        Box2D.Common.b2Settings.b2_maxRotationSquared = b2Settings.b2_maxRotation * b2Settings.b2_maxRotation;
        Box2D.Common.b2Settings.b2_contactBaumgarte = 0.2;
        Box2D.Common.b2Settings.b2_timeToSleep = 0.5;
        Box2D.Common.b2Settings.b2_linearSleepTolerance = 0.01;
        Box2D.Common.b2Settings.b2_angularSleepTolerance = 2 / 180 * b2Settings.b2_pi;
      });
    })();
    (function() {
      var b2AABB = Box2D.Collision.b2AABB, b2Color = Box2D.Common.b2Color, b2internal = Box2D.Common.b2internal, b2Settings = Box2D.Common.b2Settings, b2Mat22 = Box2D.Common.Math.b2Mat22, b2Mat33 = Box2D.Common.Math.b2Mat33, b2Math = Box2D.Common.Math.b2Math, b2Sweep = Box2D.Common.Math.b2Sweep, b2Transform = Box2D.Common.Math.b2Transform, b2Vec2 = Box2D.Common.Math.b2Vec2, b2Vec3 = Box2D.Common.Math.b2Vec3;
      b2Mat22.b2Mat22 = function() {
        this.col1 = new b2Vec2();
        this.col2 = new b2Vec2();
      };
      b2Mat22.prototype.b2Mat22 = function() {
        this.SetIdentity();
      };
      b2Mat22.FromAngle = function(angle) {
        if (angle === void 0) angle = 0;
        var mat = new b2Mat22();
        mat.Set(angle);
        return mat;
      };
      b2Mat22.FromVV = function(c1, c2) {
        var mat = new b2Mat22();
        mat.SetVV(c1, c2);
        return mat;
      };
      b2Mat22.prototype.Set = function(angle) {
        if (angle === void 0) angle = 0;
        var c = SafeTrig.safeCos(angle);
        var s = SafeTrig.safeSin(angle);
        this.col1.x = c;
        this.col2.x = -s;
        this.col1.y = s;
        this.col2.y = c;
      };
      b2Mat22.prototype.SetVV = function(c1, c2) {
        this.col1.SetV(c1);
        this.col2.SetV(c2);
      };
      b2Mat22.prototype.Copy = function() {
        var mat = new b2Mat22();
        mat.SetM(this);
        return mat;
      };
      b2Mat22.prototype.SetM = function(m) {
        this.col1.SetV(m.col1);
        this.col2.SetV(m.col2);
      };
      b2Mat22.prototype.AddM = function(m) {
        this.col1.x += m.col1.x;
        this.col1.y += m.col1.y;
        this.col2.x += m.col2.x;
        this.col2.y += m.col2.y;
      };
      b2Mat22.prototype.SetIdentity = function() {
        this.col1.x = 1;
        this.col2.x = 0;
        this.col1.y = 0;
        this.col2.y = 1;
      };
      b2Mat22.prototype.SetZero = function() {
        this.col1.x = 0;
        this.col2.x = 0;
        this.col1.y = 0;
        this.col2.y = 0;
      };
      b2Mat22.prototype.GetAngle = function() {
        return SafeTrig.SafeATan2(this.col1.y, this.col1.x);
      };
      b2Mat22.prototype.GetInverse = function(out) {
        var a = this.col1.x;
        var b = this.col2.x;
        var c = this.col1.y;
        var d = this.col2.y;
        var det = a * d - b * c;
        if (det != 0) {
          det = 1 / det;
        }
        out.col1.x = det * d;
        out.col2.x = -det * b;
        out.col1.y = -det * c;
        out.col2.y = det * a;
        return out;
      };
      b2Mat22.prototype.Solve = function(out, bX, bY) {
        if (bX === void 0) bX = 0;
        if (bY === void 0) bY = 0;
        var a11 = this.col1.x;
        var a12 = this.col2.x;
        var a21 = this.col1.y;
        var a22 = this.col2.y;
        var det = a11 * a22 - a12 * a21;
        if (det != 0) {
          det = 1 / det;
        }
        out.x = det * (a22 * bX - a12 * bY);
        out.y = det * (a11 * bY - a21 * bX);
        return out;
      };
      b2Mat22.prototype.Abs = function() {
        this.col1.Abs();
        this.col2.Abs();
      };
      b2Mat33.b2Mat33 = function() {
        this.col1 = new b2Vec3();
        this.col2 = new b2Vec3();
        this.col3 = new b2Vec3();
      };
      b2Mat33.prototype.b2Mat33 = function(c1, c2, c3) {
        if (c1 === void 0) c1 = null;
        if (c2 === void 0) c2 = null;
        if (c3 === void 0) c3 = null;
        if (!c1 && !c2 && !c3) {
          this.col1.SetZero();
          this.col2.SetZero();
          this.col3.SetZero();
        } else {
          this.col1.SetV(c1);
          this.col2.SetV(c2);
          this.col3.SetV(c3);
        }
      };
      b2Mat33.prototype.SetVVV = function(c1, c2, c3) {
        this.col1.SetV(c1);
        this.col2.SetV(c2);
        this.col3.SetV(c3);
      };
      b2Mat33.prototype.Copy = function() {
        return new b2Mat33(this.col1, this.col2, this.col3);
      };
      b2Mat33.prototype.SetM = function(m) {
        this.col1.SetV(m.col1);
        this.col2.SetV(m.col2);
        this.col3.SetV(m.col3);
      };
      b2Mat33.prototype.AddM = function(m) {
        this.col1.x += m.col1.x;
        this.col1.y += m.col1.y;
        this.col1.z += m.col1.z;
        this.col2.x += m.col2.x;
        this.col2.y += m.col2.y;
        this.col2.z += m.col2.z;
        this.col3.x += m.col3.x;
        this.col3.y += m.col3.y;
        this.col3.z += m.col3.z;
      };
      b2Mat33.prototype.SetIdentity = function() {
        this.col1.x = 1;
        this.col2.x = 0;
        this.col3.x = 0;
        this.col1.y = 0;
        this.col2.y = 1;
        this.col3.y = 0;
        this.col1.z = 0;
        this.col2.z = 0;
        this.col3.z = 1;
      };
      b2Mat33.prototype.SetZero = function() {
        this.col1.x = 0;
        this.col2.x = 0;
        this.col3.x = 0;
        this.col1.y = 0;
        this.col2.y = 0;
        this.col3.y = 0;
        this.col1.z = 0;
        this.col2.z = 0;
        this.col3.z = 0;
      };
      b2Mat33.prototype.Solve22 = function(out, bX, bY) {
        if (bX === void 0) bX = 0;
        if (bY === void 0) bY = 0;
        var a11 = this.col1.x;
        var a12 = this.col2.x;
        var a21 = this.col1.y;
        var a22 = this.col2.y;
        var det = a11 * a22 - a12 * a21;
        if (det != 0) {
          det = 1 / det;
        }
        out.x = det * (a22 * bX - a12 * bY);
        out.y = det * (a11 * bY - a21 * bX);
        return out;
      };
      b2Mat33.prototype.Solve33 = function(out, bX, bY, bZ) {
        if (bX === void 0) bX = 0;
        if (bY === void 0) bY = 0;
        if (bZ === void 0) bZ = 0;
        var a11 = this.col1.x;
        var a21 = this.col1.y;
        var a31 = this.col1.z;
        var a12 = this.col2.x;
        var a22 = this.col2.y;
        var a32 = this.col2.z;
        var a13 = this.col3.x;
        var a23 = this.col3.y;
        var a33 = this.col3.z;
        var det = a11 * (a22 * a33 - a32 * a23) + a21 * (a32 * a13 - a12 * a33) + a31 * (a12 * a23 - a22 * a13);
        if (det != 0) {
          det = 1 / det;
        }
        out.x = det * (bX * (a22 * a33 - a32 * a23) + bY * (a32 * a13 - a12 * a33) + bZ * (a12 * a23 - a22 * a13));
        out.y = det * (a11 * (bY * a33 - bZ * a23) + a21 * (bZ * a13 - bX * a33) + a31 * (bX * a23 - bY * a13));
        out.z = det * (a11 * (a22 * bZ - a32 * bY) + a21 * (a32 * bX - a12 * bZ) + a31 * (a12 * bY - a22 * bX));
        return out;
      };
      b2Math.b2Math = function() {
      };
      b2Math.IsValid = function(x) {
        if (x === void 0) x = 0;
        return isFinite(x);
      };
      b2Math.Dot = function(a, b) {
        return a.x * b.x + a.y * b.y;
      };
      b2Math.CrossVV = function(a, b) {
        return a.x * b.y - a.y * b.x;
      };
      b2Math.CrossVF = function(a, s) {
        if (s === void 0) s = 0;
        var v = new b2Vec2(s * a.y, -s * a.x);
        return v;
      };
      b2Math.CrossFV = function(s, a) {
        if (s === void 0) s = 0;
        var v = new b2Vec2(-s * a.y, s * a.x);
        return v;
      };
      b2Math.MulMV = function(A, v) {
        var u = new b2Vec2(A.col1.x * v.x + A.col2.x * v.y, A.col1.y * v.x + A.col2.y * v.y);
        return u;
      };
      b2Math.MulTMV = function(A, v) {
        var u = new b2Vec2(b2Math.Dot(v, A.col1), b2Math.Dot(v, A.col2));
        return u;
      };
      b2Math.MulX = function(T, v) {
        var a = b2Math.MulMV(T.R, v);
        a.x += T.position.x;
        a.y += T.position.y;
        return a;
      };
      b2Math.MulXT = function(T, v) {
        var a = b2Math.SubtractVV(v, T.position);
        var tX = a.x * T.R.col1.x + a.y * T.R.col1.y;
        a.y = a.x * T.R.col2.x + a.y * T.R.col2.y;
        a.x = tX;
        return a;
      };
      b2Math.AddVV = function(a, b) {
        var v = new b2Vec2(a.x + b.x, a.y + b.y);
        return v;
      };
      b2Math.SubtractVV = function(a, b) {
        var v = new b2Vec2(a.x - b.x, a.y - b.y);
        return v;
      };
      b2Math.Distance = function(a, b) {
        var cX = a.x - b.x;
        var cY = a.y - b.y;
        return Math.sqrt(cX * cX + cY * cY);
      };
      b2Math.DistanceSquared = function(a, b) {
        var cX = a.x - b.x;
        var cY = a.y - b.y;
        return cX * cX + cY * cY;
      };
      b2Math.MulFV = function(s, a) {
        if (s === void 0) s = 0;
        var v = new b2Vec2(s * a.x, s * a.y);
        return v;
      };
      b2Math.AddMM = function(A, B) {
        var C = b2Mat22.FromVV(b2Math.AddVV(A.col1, B.col1), b2Math.AddVV(A.col2, B.col2));
        return C;
      };
      b2Math.MulMM = function(A, B) {
        var C = b2Mat22.FromVV(b2Math.MulMV(A, B.col1), b2Math.MulMV(A, B.col2));
        return C;
      };
      b2Math.MulTMM = function(A, B) {
        var c1 = new b2Vec2(b2Math.Dot(A.col1, B.col1), b2Math.Dot(A.col2, B.col1));
        var c2 = new b2Vec2(b2Math.Dot(A.col1, B.col2), b2Math.Dot(A.col2, B.col2));
        var C = b2Mat22.FromVV(c1, c2);
        return C;
      };
      b2Math.Abs = function(a) {
        if (a === void 0) a = 0;
        return a > 0 ? a : -a;
      };
      b2Math.AbsV = function(a) {
        var b = new b2Vec2(b2Math.Abs(a.x), b2Math.Abs(a.y));
        return b;
      };
      b2Math.AbsM = function(A) {
        var B = b2Mat22.FromVV(b2Math.AbsV(A.col1), b2Math.AbsV(A.col2));
        return B;
      };
      b2Math.Min = function(a, b) {
        if (a === void 0) a = 0;
        if (b === void 0) b = 0;
        return a < b ? a : b;
      };
      b2Math.MinV = function(a, b) {
        var c = new b2Vec2(b2Math.Min(a.x, b.x), b2Math.Min(a.y, b.y));
        return c;
      };
      b2Math.Max = function(a, b) {
        if (a === void 0) a = 0;
        if (b === void 0) b = 0;
        return a > b ? a : b;
      };
      b2Math.MaxV = function(a, b) {
        var c = new b2Vec2(b2Math.Max(a.x, b.x), b2Math.Max(a.y, b.y));
        return c;
      };
      b2Math.Clamp = function(a, low, high) {
        if (a === void 0) a = 0;
        if (low === void 0) low = 0;
        if (high === void 0) high = 0;
        return a < low ? low : a > high ? high : a;
      };
      b2Math.ClampV = function(a, low, high) {
        return b2Math.MaxV(low, b2Math.MinV(a, high));
      };
      b2Math.Swap = function(a, b) {
        var tmp = a[0];
        a[0] = b[0];
        b[0] = tmp;
      };
      b2Math.Random = function() {
        return Math.random() * 2 - 1;
      };
      b2Math.RandomRange = function(lo, hi) {
        if (lo === void 0) lo = 0;
        if (hi === void 0) hi = 0;
        var r = Math.random();
        r = (hi - lo) * r + lo;
        return r;
      };
      b2Math.NextPowerOfTwo = function(x) {
        if (x === void 0) x = 0;
        x |= x >> 1 & 2147483647;
        x |= x >> 2 & 1073741823;
        x |= x >> 4 & 268435455;
        x |= x >> 8 & 16777215;
        x |= x >> 16 & 65535;
        return x + 1;
      };
      b2Math.IsPowerOfTwo = function(x) {
        if (x === void 0) x = 0;
        var result = x > 0 && (x & x - 1) == 0;
        return result;
      };
      Box2D.postDefs.push(function() {
        Box2D.Common.Math.b2Math.b2Vec2_zero = new b2Vec2(0, 0);
        Box2D.Common.Math.b2Math.b2Mat22_identity = b2Mat22.FromVV(new b2Vec2(1, 0), new b2Vec2(0, 1));
        Box2D.Common.Math.b2Math.b2Transform_identity = new b2Transform(b2Math.b2Vec2_zero, b2Math.b2Mat22_identity);
      });
      b2Sweep.b2Sweep = function() {
        this.localCenter = new b2Vec2();
        this.c0 = new b2Vec2();
        this.c = new b2Vec2();
      };
      b2Sweep.prototype.Set = function(other) {
        this.localCenter.SetV(other.localCenter);
        this.c0.SetV(other.c0);
        this.c.SetV(other.c);
        this.a0 = other.a0;
        this.a = other.a;
        this.t0 = other.t0;
      };
      b2Sweep.prototype.Copy = function() {
        var copy = new b2Sweep();
        copy.localCenter.SetV(this.localCenter);
        copy.c0.SetV(this.c0);
        copy.c.SetV(this.c);
        copy.a0 = this.a0;
        copy.a = this.a;
        copy.t0 = this.t0;
        return copy;
      };
      b2Sweep.prototype.GetTransform = function(xf, alpha) {
        if (alpha === void 0) alpha = 0;
        xf.position.x = (1 - alpha) * this.c0.x + alpha * this.c.x;
        xf.position.y = (1 - alpha) * this.c0.y + alpha * this.c.y;
        var angle = (1 - alpha) * this.a0 + alpha * this.a;
        xf.R.Set(angle);
        var tMat = xf.R;
        xf.position.x -= tMat.col1.x * this.localCenter.x + tMat.col2.x * this.localCenter.y;
        xf.position.y -= tMat.col1.y * this.localCenter.x + tMat.col2.y * this.localCenter.y;
      };
      b2Sweep.prototype.Advance = function(t) {
        if (t === void 0) t = 0;
        if (this.t0 < t && 1 - this.t0 > Number.MIN_VALUE) {
          var alpha = (t - this.t0) / (1 - this.t0);
          this.c0.x = (1 - alpha) * this.c0.x + alpha * this.c.x;
          this.c0.y = (1 - alpha) * this.c0.y + alpha * this.c.y;
          this.a0 = (1 - alpha) * this.a0 + alpha * this.a;
          this.t0 = t;
        }
      };
      b2Transform.b2Transform = function() {
        this.position = new b2Vec2();
        this.R = new b2Mat22();
      };
      b2Transform.prototype.b2Transform = function(pos, r) {
        if (pos === void 0) pos = null;
        if (r === void 0) r = null;
        if (pos) {
          this.position.SetV(pos);
          this.R.SetM(r);
        }
      };
      b2Transform.prototype.Initialize = function(pos, r) {
        this.position.SetV(pos);
        this.R.SetM(r);
      };
      b2Transform.prototype.SetIdentity = function() {
        this.position.SetZero();
        this.R.SetIdentity();
      };
      b2Transform.prototype.Set = function(x) {
        this.position.SetV(x.position);
        this.R.SetM(x.R);
      };
      b2Transform.prototype.GetAngle = function() {
        return SafeTrig.SafeATan2(this.R.col1.y, this.R.col1.x);
      };
      b2Vec2.b2Vec2 = function() {
      };
      b2Vec2.prototype.b2Vec2 = function(x_, y_) {
        if (x_ === void 0) x_ = 0;
        if (y_ === void 0) y_ = 0;
        this.x = x_;
        this.y = y_;
      };
      b2Vec2.prototype.SetZero = function() {
        this.x = 0;
        this.y = 0;
      };
      b2Vec2.prototype.Set = function(x_, y_) {
        if (x_ === void 0) x_ = 0;
        if (y_ === void 0) y_ = 0;
        this.x = x_;
        this.y = y_;
      };
      b2Vec2.prototype.SetV = function(v) {
        this.x = v.x;
        this.y = v.y;
      };
      b2Vec2.prototype.GetNegative = function() {
        return new b2Vec2(-this.x, -this.y);
      };
      b2Vec2.prototype.NegativeSelf = function() {
        this.x = -this.x;
        this.y = -this.y;
      };
      b2Vec2.Make = function(x_, y_) {
        if (x_ === void 0) x_ = 0;
        if (y_ === void 0) y_ = 0;
        return new b2Vec2(x_, y_);
      };
      b2Vec2.prototype.Copy = function() {
        return new b2Vec2(this.x, this.y);
      };
      b2Vec2.prototype.Add = function(v) {
        this.x += v.x;
        this.y += v.y;
      };
      b2Vec2.prototype.Subtract = function(v) {
        this.x -= v.x;
        this.y -= v.y;
      };
      b2Vec2.prototype.Multiply = function(a) {
        if (a === void 0) a = 0;
        this.x *= a;
        this.y *= a;
      };
      b2Vec2.prototype.MulM = function(A) {
        var tX = this.x;
        this.x = A.col1.x * tX + A.col2.x * this.y;
        this.y = A.col1.y * tX + A.col2.y * this.y;
      };
      b2Vec2.prototype.MulTM = function(A) {
        var tX = b2Math.Dot(this, A.col1);
        this.y = b2Math.Dot(this, A.col2);
        this.x = tX;
      };
      b2Vec2.prototype.CrossVF = function(s) {
        if (s === void 0) s = 0;
        var tX = this.x;
        this.x = s * this.y;
        this.y = -s * tX;
      };
      b2Vec2.prototype.CrossFV = function(s) {
        if (s === void 0) s = 0;
        var tX = this.x;
        this.x = -s * this.y;
        this.y = s * tX;
      };
      b2Vec2.prototype.MinV = function(b) {
        this.x = this.x < b.x ? this.x : b.x;
        this.y = this.y < b.y ? this.y : b.y;
      };
      b2Vec2.prototype.MaxV = function(b) {
        this.x = this.x > b.x ? this.x : b.x;
        this.y = this.y > b.y ? this.y : b.y;
      };
      b2Vec2.prototype.Abs = function() {
        if (this.x < 0) this.x = -this.x;
        if (this.y < 0) this.y = -this.y;
      };
      b2Vec2.prototype.Length = function() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
      };
      b2Vec2.prototype.LengthSquared = function() {
        return this.x * this.x + this.y * this.y;
      };
      b2Vec2.prototype.Normalize = function() {
        var length = Math.sqrt(this.x * this.x + this.y * this.y);
        if (length < Number.MIN_VALUE) {
          return 0;
        }
        var invLength = 1 / length;
        this.x *= invLength;
        this.y *= invLength;
        return length;
      };
      b2Vec2.prototype.IsValid = function() {
        return b2Math.IsValid(this.x) && b2Math.IsValid(this.y);
      };
      b2Vec3.b2Vec3 = function() {
      };
      b2Vec3.prototype.b2Vec3 = function(x, y, z) {
        if (x === void 0) x = 0;
        if (y === void 0) y = 0;
        if (z === void 0) z = 0;
        this.x = x;
        this.y = y;
        this.z = z;
      };
      b2Vec3.prototype.SetZero = function() {
        this.x = this.y = this.z = 0;
      };
      b2Vec3.prototype.Set = function(x, y, z) {
        if (x === void 0) x = 0;
        if (y === void 0) y = 0;
        if (z === void 0) z = 0;
        this.x = x;
        this.y = y;
        this.z = z;
      };
      b2Vec3.prototype.SetV = function(v) {
        this.x = v.x;
        this.y = v.y;
        this.z = v.z;
      };
      b2Vec3.prototype.GetNegative = function() {
        return new b2Vec3(-this.x, -this.y, -this.z);
      };
      b2Vec3.prototype.NegativeSelf = function() {
        this.x = -this.x;
        this.y = -this.y;
        this.z = -this.z;
      };
      b2Vec3.prototype.Copy = function() {
        return new b2Vec3(this.x, this.y, this.z);
      };
      b2Vec3.prototype.Add = function(v) {
        this.x += v.x;
        this.y += v.y;
        this.z += v.z;
      };
      b2Vec3.prototype.Subtract = function(v) {
        this.x -= v.x;
        this.y -= v.y;
        this.z -= v.z;
      };
      b2Vec3.prototype.Multiply = function(a) {
        if (a === void 0) a = 0;
        this.x *= a;
        this.y *= a;
        this.z *= a;
      };
    })();
    (function() {
      var b2ControllerEdge = Box2D.Dynamics.Controllers.b2ControllerEdge, b2Mat22 = Box2D.Common.Math.b2Mat22, b2Mat33 = Box2D.Common.Math.b2Mat33, b2Math = Box2D.Common.Math.b2Math, b2Sweep = Box2D.Common.Math.b2Sweep, b2Transform = Box2D.Common.Math.b2Transform, b2Vec2 = Box2D.Common.Math.b2Vec2, b2Vec3 = Box2D.Common.Math.b2Vec3, b2Color = Box2D.Common.b2Color, b2internal = Box2D.Common.b2internal, b2Settings = Box2D.Common.b2Settings, b2AABB = Box2D.Collision.b2AABB, b2Bound = Box2D.Collision.b2Bound, b2BoundValues = Box2D.Collision.b2BoundValues, b2Collision = Box2D.Collision.b2Collision, b2ContactID = Box2D.Collision.b2ContactID, b2ContactPoint = Box2D.Collision.b2ContactPoint, b2Distance = Box2D.Collision.b2Distance, b2DistanceInput = Box2D.Collision.b2DistanceInput, b2DistanceOutput = Box2D.Collision.b2DistanceOutput, b2DistanceProxy = Box2D.Collision.b2DistanceProxy, b2DynamicTree = Box2D.Collision.b2DynamicTree, b2DynamicTreeBroadPhase = Box2D.Collision.b2DynamicTreeBroadPhase, b2DynamicTreeNode = Box2D.Collision.b2DynamicTreeNode, b2DynamicTreePair = Box2D.Collision.b2DynamicTreePair, b2Manifold = Box2D.Collision.b2Manifold, b2ManifoldPoint = Box2D.Collision.b2ManifoldPoint, b2Point = Box2D.Collision.b2Point, b2RayCastInput = Box2D.Collision.b2RayCastInput, b2RayCastOutput = Box2D.Collision.b2RayCastOutput, b2Segment = Box2D.Collision.b2Segment, b2SeparationFunction = Box2D.Collision.b2SeparationFunction, b2Simplex = Box2D.Collision.b2Simplex, b2SimplexCache = Box2D.Collision.b2SimplexCache, b2SimplexVertex = Box2D.Collision.b2SimplexVertex, b2TimeOfImpact = Box2D.Collision.b2TimeOfImpact, b2TOIInput = Box2D.Collision.b2TOIInput, b2WorldManifold = Box2D.Collision.b2WorldManifold, ClipVertex = Box2D.Collision.ClipVertex, Features = Box2D.Collision.Features, IBroadPhase = Box2D.Collision.IBroadPhase, b2CircleShape = Box2D.Collision.Shapes.b2CircleShape, b2EdgeChainDef = Box2D.Collision.Shapes.b2EdgeChainDef, b2EdgeShape = Box2D.Collision.Shapes.b2EdgeShape, b2MassData = Box2D.Collision.Shapes.b2MassData, b2PolygonShape = Box2D.Collision.Shapes.b2PolygonShape, b2Shape = Box2D.Collision.Shapes.b2Shape, b2Body = Box2D.Dynamics.b2Body, b2BodyDef = Box2D.Dynamics.b2BodyDef, b2ContactFilter = Box2D.Dynamics.b2ContactFilter, b2ContactImpulse = Box2D.Dynamics.b2ContactImpulse, b2ContactListener = Box2D.Dynamics.b2ContactListener, b2ContactManager = Box2D.Dynamics.b2ContactManager, b2DebugDraw = Box2D.Dynamics.b2DebugDraw, b2DestructionListener = Box2D.Dynamics.b2DestructionListener, b2FilterData = Box2D.Dynamics.b2FilterData, b2Fixture = Box2D.Dynamics.b2Fixture, b2FixtureDef = Box2D.Dynamics.b2FixtureDef, b2Island = Box2D.Dynamics.b2Island, b2TimeStep = Box2D.Dynamics.b2TimeStep, b2World = Box2D.Dynamics.b2World, b2CircleContact = Box2D.Dynamics.Contacts.b2CircleContact, b2Contact = Box2D.Dynamics.Contacts.b2Contact, b2ContactConstraint = Box2D.Dynamics.Contacts.b2ContactConstraint, b2ContactConstraintPoint = Box2D.Dynamics.Contacts.b2ContactConstraintPoint, b2ContactEdge = Box2D.Dynamics.Contacts.b2ContactEdge, b2ContactFactory = Box2D.Dynamics.Contacts.b2ContactFactory, b2ContactRegister = Box2D.Dynamics.Contacts.b2ContactRegister, b2ContactResult = Box2D.Dynamics.Contacts.b2ContactResult, b2ContactSolver = Box2D.Dynamics.Contacts.b2ContactSolver, b2EdgeAndCircleContact = Box2D.Dynamics.Contacts.b2EdgeAndCircleContact, b2NullContact = Box2D.Dynamics.Contacts.b2NullContact, b2PolyAndCircleContact = Box2D.Dynamics.Contacts.b2PolyAndCircleContact, b2PolyAndEdgeContact = Box2D.Dynamics.Contacts.b2PolyAndEdgeContact, b2PolygonContact = Box2D.Dynamics.Contacts.b2PolygonContact, b2PositionSolverManifold = Box2D.Dynamics.Contacts.b2PositionSolverManifold, b2Controller = Box2D.Dynamics.Controllers.b2Controller, b2DistanceJoint = Box2D.Dynamics.Joints.b2DistanceJoint, b2DistanceJointDef = Box2D.Dynamics.Joints.b2DistanceJointDef, b2FrictionJoint = Box2D.Dynamics.Joints.b2FrictionJoint, b2FrictionJointDef = Box2D.Dynamics.Joints.b2FrictionJointDef, b2GearJoint = Box2D.Dynamics.Joints.b2GearJoint, b2GearJointDef = Box2D.Dynamics.Joints.b2GearJointDef, b2Jacobian = Box2D.Dynamics.Joints.b2Jacobian, b2Joint = Box2D.Dynamics.Joints.b2Joint, b2JointDef = Box2D.Dynamics.Joints.b2JointDef, b2JointEdge = Box2D.Dynamics.Joints.b2JointEdge, b2LineJoint = Box2D.Dynamics.Joints.b2LineJoint, b2LineJointDef = Box2D.Dynamics.Joints.b2LineJointDef, b2MouseJoint = Box2D.Dynamics.Joints.b2MouseJoint, b2MouseJointDef = Box2D.Dynamics.Joints.b2MouseJointDef, b2PrismaticJoint = Box2D.Dynamics.Joints.b2PrismaticJoint, b2PrismaticJointDef = Box2D.Dynamics.Joints.b2PrismaticJointDef, b2PulleyJoint = Box2D.Dynamics.Joints.b2PulleyJoint, b2PulleyJointDef = Box2D.Dynamics.Joints.b2PulleyJointDef, b2RevoluteJoint = Box2D.Dynamics.Joints.b2RevoluteJoint, b2RevoluteJointDef = Box2D.Dynamics.Joints.b2RevoluteJointDef, b2WeldJoint = Box2D.Dynamics.Joints.b2WeldJoint, b2WeldJointDef = Box2D.Dynamics.Joints.b2WeldJointDef;
      b2Body.b2Body = function() {
        this.m_xf = new b2Transform();
        this.m_sweep = new b2Sweep();
        this.m_linearVelocity = new b2Vec2();
        this.m_force = new b2Vec2();
      };
      b2Body.prototype.connectEdges = function(s1, s2, angle1) {
        if (angle1 === void 0) angle1 = 0;
        var angle2 = SafeTrig.SafeATan2(s2.GetDirectionVector().y, s2.GetDirectionVector().x);
        var coreOffset = SafeTrig.SafeTan((angle2 - angle1) * 0.5);
        var core = b2Math.MulFV(coreOffset, s2.GetDirectionVector());
        core = b2Math.SubtractVV(core, s2.GetNormalVector());
        core = b2Math.MulFV(b2Settings.b2_toiSlop, core);
        core = b2Math.AddVV(core, s2.GetVertex1());
        var cornerDir = b2Math.AddVV(s1.GetDirectionVector(), s2.GetDirectionVector());
        cornerDir.Normalize();
        var convex = b2Math.Dot(s1.GetDirectionVector(), s2.GetNormalVector()) > 0;
        s1.SetNextEdge(s2, core, cornerDir, convex);
        s2.SetPrevEdge(s1, core, cornerDir, convex);
        return angle2;
      };
      b2Body.prototype.CreateFixture = function(def) {
        if (this.m_world.IsLocked() == true) {
          return null;
        }
        var fixture = new b2Fixture();
        fixture.Create(this, this.m_xf, def);
        if (this.m_flags & b2Body.e_activeFlag) {
          var broadPhase = this.m_world.m_contactManager.m_broadPhase;
          fixture.CreateProxy(broadPhase, this.m_xf);
        }
        fixture.m_next = this.m_fixtureList;
        this.m_fixtureList = fixture;
        ++this.m_fixtureCount;
        fixture.m_body = this;
        if (fixture.m_density > 0) {
          this.ResetMassData();
        }
        this.m_world.m_flags |= b2World.e_newFixture;
        return fixture;
      };
      b2Body.prototype.CreateFixture2 = function(shape, density) {
        if (density === void 0) density = 0;
        var def = new b2FixtureDef();
        def.shape = shape;
        def.density = density;
        return this.CreateFixture(def);
      };
      b2Body.prototype.DestroyFixture = function(fixture) {
        if (this.m_world.IsLocked() == true) {
          return;
        }
        var node = this.m_fixtureList;
        var ppF = null;
        var found = false;
        while (node != null) {
          if (node == fixture) {
            if (ppF) ppF.m_next = fixture.m_next;
            else this.m_fixtureList = fixture.m_next;
            found = true;
            break;
          }
          ppF = node;
          node = node.m_next;
        }
        var edge = this.m_contactList;
        while (edge) {
          var c = edge.contact;
          edge = edge.next;
          var fixtureA = c.GetFixtureA();
          var fixtureB = c.GetFixtureB();
          if (fixture == fixtureA || fixture == fixtureB) {
            this.m_world.m_contactManager.Destroy(c);
          }
        }
        if (this.m_flags & b2Body.e_activeFlag) {
          var broadPhase = this.m_world.m_contactManager.m_broadPhase;
          fixture.DestroyProxy(broadPhase);
        } else {
        }
        fixture.Destroy();
        fixture.m_body = null;
        fixture.m_next = null;
        --this.m_fixtureCount;
        this.ResetMassData();
      };
      b2Body.prototype.SetPositionAndAngle = function(position, angle) {
        if (angle === void 0) angle = 0;
        var f;
        if (this.m_world.IsLocked() == true) {
          return;
        }
        this.m_xf.R.Set(angle);
        this.m_xf.position.SetV(position);
        var tMat = this.m_xf.R;
        var tVec = this.m_sweep.localCenter;
        this.m_sweep.c.x = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
        this.m_sweep.c.y = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
        this.m_sweep.c.x += this.m_xf.position.x;
        this.m_sweep.c.y += this.m_xf.position.y;
        this.m_sweep.c0.SetV(this.m_sweep.c);
        this.m_sweep.a0 = this.m_sweep.a = angle;
        var broadPhase = this.m_world.m_contactManager.m_broadPhase;
        for (f = this.m_fixtureList; f; f = f.m_next) {
          f.Synchronize(broadPhase, this.m_xf, this.m_xf);
        }
        this.m_world.m_contactManager.FindNewContacts();
      };
      b2Body.prototype.SetTransform = function(xf) {
        this.SetPositionAndAngle(xf.position, xf.GetAngle());
      };
      b2Body.prototype.GetTransform = function() {
        return this.m_xf;
      };
      b2Body.prototype.GetPosition = function() {
        return this.m_xf.position;
      };
      b2Body.prototype.SetPosition = function(position) {
        this.SetPositionAndAngle(position, this.GetAngle());
      };
      b2Body.prototype.GetAngle = function() {
        return this.m_sweep.a;
      };
      b2Body.prototype.SetAngle = function(angle) {
        if (angle === void 0) angle = 0;
        this.SetPositionAndAngle(this.GetPosition(), angle);
      };
      b2Body.prototype.GetWorldCenter = function() {
        return this.m_sweep.c;
      };
      b2Body.prototype.GetLocalCenter = function() {
        return this.m_sweep.localCenter;
      };
      b2Body.prototype.SetLinearVelocity = function(v) {
        if (this.m_type == b2Body.b2_staticBody) {
          return;
        }
        this.m_linearVelocity.SetV(v);
      };
      b2Body.prototype.GetLinearVelocity = function() {
        return this.m_linearVelocity;
      };
      b2Body.prototype.SetAngularVelocity = function(omega) {
        if (omega === void 0) omega = 0;
        if (this.m_type == b2Body.b2_staticBody) {
          return;
        }
        this.m_angularVelocity = omega;
      };
      b2Body.prototype.GetAngularVelocity = function() {
        return this.m_angularVelocity;
      };
      b2Body.prototype.GetDefinition = function() {
        var bd = new b2BodyDef();
        bd.type = this.GetType();
        bd.allowSleep = (this.m_flags & b2Body.e_allowSleepFlag) == b2Body.e_allowSleepFlag;
        bd.angle = this.GetAngle();
        bd.angularDamping = this.m_angularDamping;
        bd.angularVelocity = this.m_angularVelocity;
        bd.fixedRotation = (this.m_flags & b2Body.e_fixedRotationFlag) == b2Body.e_fixedRotationFlag;
        bd.bullet = (this.m_flags & b2Body.e_bulletFlag) == b2Body.e_bulletFlag;
        bd.awake = (this.m_flags & b2Body.e_awakeFlag) == b2Body.e_awakeFlag;
        bd.linearDamping = this.m_linearDamping;
        bd.linearVelocity.SetV(this.GetLinearVelocity());
        bd.position = this.GetPosition();
        bd.userData = this.GetUserData();
        return bd;
      };
      b2Body.prototype.ApplyForce = function(force, point2) {
        if (this.m_type != b2Body.b2_dynamicBody) {
          return;
        }
        if (this.IsAwake() == false) {
          this.SetAwake(true);
        }
        this.m_force.x += force.x;
        this.m_force.y += force.y;
        this.m_torque += (point2.x - this.m_sweep.c.x) * force.y - (point2.y - this.m_sweep.c.y) * force.x;
      };
      b2Body.prototype.ApplyTorque = function(torque) {
        if (torque === void 0) torque = 0;
        if (this.m_type != b2Body.b2_dynamicBody) {
          return;
        }
        if (this.IsAwake() == false) {
          this.SetAwake(true);
        }
        this.m_torque += torque;
      };
      b2Body.prototype.ApplyImpulse = function(impulse, point2) {
        if (this.m_type != b2Body.b2_dynamicBody) {
          return;
        }
        if (this.IsAwake() == false) {
          this.SetAwake(true);
        }
        this.m_linearVelocity.x += this.m_invMass * impulse.x;
        this.m_linearVelocity.y += this.m_invMass * impulse.y;
        this.m_angularVelocity += this.m_invI * ((point2.x - this.m_sweep.c.x) * impulse.y - (point2.y - this.m_sweep.c.y) * impulse.x);
      };
      b2Body.prototype.Split = function(callback) {
        var linearVelocity = this.GetLinearVelocity().Copy();
        var angularVelocity = this.GetAngularVelocity();
        var center = this.GetWorldCenter();
        var body1 = this;
        var body2 = this.m_world.CreateBody(this.GetDefinition());
        var prev;
        for (var f = body1.m_fixtureList; f; ) {
          if (callback(f)) {
            var next = f.m_next;
            if (prev) {
              prev.m_next = next;
            } else {
              body1.m_fixtureList = next;
            }
            body1.m_fixtureCount--;
            f.m_next = body2.m_fixtureList;
            body2.m_fixtureList = f;
            body2.m_fixtureCount++;
            f.m_body = body2;
            f = next;
          } else {
            prev = f;
            f = f.m_next;
          }
        }
        body1.ResetMassData();
        body2.ResetMassData();
        var center1 = body1.GetWorldCenter();
        var center2 = body2.GetWorldCenter();
        var velocity1 = b2Math.AddVV(linearVelocity, b2Math.CrossFV(angularVelocity, b2Math.SubtractVV(center1, center)));
        var velocity2 = b2Math.AddVV(linearVelocity, b2Math.CrossFV(angularVelocity, b2Math.SubtractVV(center2, center)));
        body1.SetLinearVelocity(velocity1);
        body2.SetLinearVelocity(velocity2);
        body1.SetAngularVelocity(angularVelocity);
        body2.SetAngularVelocity(angularVelocity);
        body1.SynchronizeFixtures();
        body2.SynchronizeFixtures();
        return body2;
      };
      b2Body.prototype.Merge = function(other) {
        var f;
        for (f = other.m_fixtureList; f; ) {
          var next = f.m_next;
          other.m_fixtureCount--;
          f.m_next = this.m_fixtureList;
          this.m_fixtureList = f;
          this.m_fixtureCount++;
          f.m_body = body2;
          f = next;
        }
        body1.m_fixtureCount = 0;
        var body1 = this;
        var body2 = other;
        var center1 = body1.GetWorldCenter();
        var center2 = body2.GetWorldCenter();
        var velocity1 = body1.GetLinearVelocity().Copy();
        var velocity2 = body2.GetLinearVelocity().Copy();
        var angular1 = body1.GetAngularVelocity();
        var angular = body2.GetAngularVelocity();
        body1.ResetMassData();
        this.SynchronizeFixtures();
      };
      b2Body.prototype.GetMass = function() {
        return this.m_mass;
      };
      b2Body.prototype.GetInertia = function() {
        return this.m_I;
      };
      b2Body.prototype.GetMassData = function(data) {
        data.mass = this.m_mass;
        data.I = this.m_I;
        data.center.SetV(this.m_sweep.localCenter);
      };
      b2Body.prototype.SetMassData = function(massData) {
        b2Settings.b2Assert(this.m_world.IsLocked() == false);
        if (this.m_world.IsLocked() == true) {
          return;
        }
        if (this.m_type != b2Body.b2_dynamicBody) {
          return;
        }
        this.m_invMass = 0;
        this.m_I = 0;
        this.m_invI = 0;
        this.m_mass = massData.mass;
        if (this.m_mass <= 0) {
          this.m_mass = 1;
        }
        this.m_invMass = 1 / this.m_mass;
        if (massData.I > 0 && (this.m_flags & b2Body.e_fixedRotationFlag) == 0) {
          this.m_I = massData.I - this.m_mass * (massData.center.x * massData.center.x + massData.center.y * massData.center.y);
          this.m_invI = 1 / this.m_I;
        }
        var oldCenter = this.m_sweep.c.Copy();
        this.m_sweep.localCenter.SetV(massData.center);
        this.m_sweep.c0.SetV(b2Math.MulX(this.m_xf, this.m_sweep.localCenter));
        this.m_sweep.c.SetV(this.m_sweep.c0);
        this.m_linearVelocity.x += this.m_angularVelocity * -(this.m_sweep.c.y - oldCenter.y);
        this.m_linearVelocity.y += this.m_angularVelocity * +(this.m_sweep.c.x - oldCenter.x);
      };
      b2Body.prototype.ResetMassData = function() {
        this.m_mass = 0;
        this.m_invMass = 0;
        this.m_I = 0;
        this.m_invI = 0;
        this.m_sweep.localCenter.SetZero();
        if (this.m_type == b2Body.b2_staticBody || this.m_type == b2Body.b2_kinematicBody) {
          return;
        }
        var center = b2Vec2.Make(0, 0);
        for (var f = this.m_fixtureList; f; f = f.m_next) {
          if (f.m_density == 0) {
            continue;
          }
          var massData = f.GetMassData();
          this.m_mass += massData.mass;
          center.x += massData.center.x * massData.mass;
          center.y += massData.center.y * massData.mass;
          this.m_I += massData.I;
        }
        if (this.m_mass > 0) {
          this.m_invMass = 1 / this.m_mass;
          center.x *= this.m_invMass;
          center.y *= this.m_invMass;
        } else {
          this.m_mass = 1;
          this.m_invMass = 1;
        }
        if (this.m_I > 0 && (this.m_flags & b2Body.e_fixedRotationFlag) == 0) {
          this.m_I -= this.m_mass * (center.x * center.x + center.y * center.y);
          this.m_I *= this.m_inertiaScale;
          b2Settings.b2Assert(this.m_I > 0);
          this.m_invI = 1 / this.m_I;
        } else {
          this.m_I = 0;
          this.m_invI = 0;
        }
        var oldCenter = this.m_sweep.c.Copy();
        this.m_sweep.localCenter.SetV(center);
        this.m_sweep.c0.SetV(b2Math.MulX(this.m_xf, this.m_sweep.localCenter));
        this.m_sweep.c.SetV(this.m_sweep.c0);
        this.m_linearVelocity.x += this.m_angularVelocity * -(this.m_sweep.c.y - oldCenter.y);
        this.m_linearVelocity.y += this.m_angularVelocity * +(this.m_sweep.c.x - oldCenter.x);
      };
      b2Body.prototype.GetWorldPoint = function(localPoint) {
        var A = this.m_xf.R;
        var u = new b2Vec2(A.col1.x * localPoint.x + A.col2.x * localPoint.y, A.col1.y * localPoint.x + A.col2.y * localPoint.y);
        u.x += this.m_xf.position.x;
        u.y += this.m_xf.position.y;
        return u;
      };
      b2Body.prototype.GetWorldVector = function(localVector) {
        return b2Math.MulMV(this.m_xf.R, localVector);
      };
      b2Body.prototype.GetLocalPoint = function(worldPoint) {
        return b2Math.MulXT(this.m_xf, worldPoint);
      };
      b2Body.prototype.GetLocalVector = function(worldVector) {
        return b2Math.MulTMV(this.m_xf.R, worldVector);
      };
      b2Body.prototype.GetLinearVelocityFromWorldPoint = function(worldPoint) {
        return new b2Vec2(this.m_linearVelocity.x - this.m_angularVelocity * (worldPoint.y - this.m_sweep.c.y), this.m_linearVelocity.y + this.m_angularVelocity * (worldPoint.x - this.m_sweep.c.x));
      };
      b2Body.prototype.GetLinearVelocityFromLocalPoint = function(localPoint) {
        var A = this.m_xf.R;
        var worldPoint = new b2Vec2(A.col1.x * localPoint.x + A.col2.x * localPoint.y, A.col1.y * localPoint.x + A.col2.y * localPoint.y);
        worldPoint.x += this.m_xf.position.x;
        worldPoint.y += this.m_xf.position.y;
        return new b2Vec2(this.m_linearVelocity.x - this.m_angularVelocity * (worldPoint.y - this.m_sweep.c.y), this.m_linearVelocity.y + this.m_angularVelocity * (worldPoint.x - this.m_sweep.c.x));
      };
      b2Body.prototype.GetLinearDamping = function() {
        return this.m_linearDamping;
      };
      b2Body.prototype.SetLinearDamping = function(linearDamping) {
        if (linearDamping === void 0) linearDamping = 0;
        this.m_linearDamping = linearDamping;
      };
      b2Body.prototype.GetAngularDamping = function() {
        return this.m_angularDamping;
      };
      b2Body.prototype.SetAngularDamping = function(angularDamping) {
        if (angularDamping === void 0) angularDamping = 0;
        this.m_angularDamping = angularDamping;
      };
      b2Body.prototype.SetType = function(type) {
        if (type === void 0) type = 0;
        if (this.m_type == type) {
          return;
        }
        this.m_type = type;
        this.ResetMassData();
        if (this.m_type == b2Body.b2_staticBody) {
          this.m_linearVelocity.SetZero();
          this.m_angularVelocity = 0;
        }
        this.SetAwake(true);
        this.m_force.SetZero();
        this.m_torque = 0;
        for (var ce = this.m_contactList; ce; ce = ce.next) {
          ce.contact.FlagForFiltering();
        }
      };
      b2Body.prototype.GetType = function() {
        return this.m_type;
      };
      b2Body.prototype.SetBullet = function(flag) {
        if (flag) {
          this.m_flags |= b2Body.e_bulletFlag;
        } else {
          this.m_flags &= ~b2Body.e_bulletFlag;
        }
      };
      b2Body.prototype.IsBullet = function() {
        return (this.m_flags & b2Body.e_bulletFlag) == b2Body.e_bulletFlag;
      };
      b2Body.prototype.SetSleepingAllowed = function(flag) {
        if (flag) {
          this.m_flags |= b2Body.e_allowSleepFlag;
        } else {
          this.m_flags &= ~b2Body.e_allowSleepFlag;
          this.SetAwake(true);
        }
      };
      b2Body.prototype.SetAwake = function(flag) {
        if (flag) {
          this.m_flags |= b2Body.e_awakeFlag;
          this.m_sleepTime = 0;
        } else {
          this.m_flags &= ~b2Body.e_awakeFlag;
          this.m_sleepTime = 0;
          this.m_linearVelocity.SetZero();
          this.m_angularVelocity = 0;
          this.m_force.SetZero();
          this.m_torque = 0;
        }
      };
      b2Body.prototype.IsAwake = function() {
        return (this.m_flags & b2Body.e_awakeFlag) == b2Body.e_awakeFlag;
      };
      b2Body.prototype.SetFixedRotation = function(fixed) {
        if (fixed) {
          this.m_flags |= b2Body.e_fixedRotationFlag;
        } else {
          this.m_flags &= ~b2Body.e_fixedRotationFlag;
        }
        this.ResetMassData();
      };
      b2Body.prototype.IsFixedRotation = function() {
        return (this.m_flags & b2Body.e_fixedRotationFlag) == b2Body.e_fixedRotationFlag;
      };
      b2Body.prototype.SetActive = function(flag) {
        if (flag == this.IsActive()) {
          return;
        }
        var broadPhase;
        var f;
        if (flag) {
          this.m_flags |= b2Body.e_activeFlag;
          broadPhase = this.m_world.m_contactManager.m_broadPhase;
          for (f = this.m_fixtureList; f; f = f.m_next) {
            f.CreateProxy(broadPhase, this.m_xf);
          }
        } else {
          this.m_flags &= ~b2Body.e_activeFlag;
          broadPhase = this.m_world.m_contactManager.m_broadPhase;
          for (f = this.m_fixtureList; f; f = f.m_next) {
            f.DestroyProxy(broadPhase);
          }
          var ce = this.m_contactList;
          while (ce) {
            var ce0 = ce;
            ce = ce.next;
            this.m_world.m_contactManager.Destroy(ce0.contact);
          }
          this.m_contactList = null;
        }
      };
      b2Body.prototype.IsActive = function() {
        return (this.m_flags & b2Body.e_activeFlag) == b2Body.e_activeFlag;
      };
      b2Body.prototype.IsSleepingAllowed = function() {
        return (this.m_flags & b2Body.e_allowSleepFlag) == b2Body.e_allowSleepFlag;
      };
      b2Body.prototype.GetFixtureList = function() {
        return this.m_fixtureList;
      };
      b2Body.prototype.GetJointList = function() {
        return this.m_jointList;
      };
      b2Body.prototype.GetControllerList = function() {
        return this.m_controllerList;
      };
      b2Body.prototype.GetContactList = function() {
        return this.m_contactList;
      };
      b2Body.prototype.GetNext = function() {
        return this.m_next;
      };
      b2Body.prototype.GetUserData = function() {
        return this.m_userData;
      };
      b2Body.prototype.SetUserData = function(data) {
        this.m_userData = data;
      };
      b2Body.prototype.GetWorld = function() {
        return this.m_world;
      };
      b2Body.prototype.b2Body = function(bd, world) {
        this.m_flags = 0;
        if (bd.bullet) {
          this.m_flags |= b2Body.e_bulletFlag;
        }
        if (bd.fixedRotation) {
          this.m_flags |= b2Body.e_fixedRotationFlag;
        }
        if (bd.allowSleep) {
          this.m_flags |= b2Body.e_allowSleepFlag;
        }
        if (bd.awake) {
          this.m_flags |= b2Body.e_awakeFlag;
        }
        if (bd.active) {
          this.m_flags |= b2Body.e_activeFlag;
        }
        this.m_world = world;
        this.m_xf.position.SetV(bd.position);
        this.m_xf.R.Set(bd.angle);
        this.m_sweep.localCenter.SetZero();
        this.m_sweep.t0 = 1;
        this.m_sweep.a0 = this.m_sweep.a = bd.angle;
        var tMat = this.m_xf.R;
        var tVec = this.m_sweep.localCenter;
        this.m_sweep.c.x = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
        this.m_sweep.c.y = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
        this.m_sweep.c.x += this.m_xf.position.x;
        this.m_sweep.c.y += this.m_xf.position.y;
        this.m_sweep.c0.SetV(this.m_sweep.c);
        this.m_jointList = null;
        this.m_controllerList = null;
        this.m_contactList = null;
        this.m_controllerCount = 0;
        this.m_prev = null;
        this.m_next = null;
        this.m_linearVelocity.SetV(bd.linearVelocity);
        this.m_angularVelocity = bd.angularVelocity;
        this.m_linearDamping = bd.linearDamping;
        this.m_angularDamping = bd.angularDamping;
        this.m_force.Set(0, 0);
        this.m_torque = 0;
        this.m_sleepTime = 0;
        this.m_type = bd.type;
        if (this.m_type == b2Body.b2_dynamicBody) {
          this.m_mass = 1;
          this.m_invMass = 1;
        } else {
          this.m_mass = 0;
          this.m_invMass = 0;
        }
        this.m_I = 0;
        this.m_invI = 0;
        this.m_inertiaScale = bd.inertiaScale;
        this.m_userData = bd.userData;
        this.m_fixtureList = null;
        this.m_fixtureCount = 0;
      };
      b2Body.prototype.SynchronizeFixtures = function() {
        var xf1 = b2Body.s_xf1;
        xf1.R.Set(this.m_sweep.a0);
        var tMat = xf1.R;
        var tVec = this.m_sweep.localCenter;
        xf1.position.x = this.m_sweep.c0.x - (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
        xf1.position.y = this.m_sweep.c0.y - (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
        var f;
        var broadPhase = this.m_world.m_contactManager.m_broadPhase;
        for (f = this.m_fixtureList; f; f = f.m_next) {
          f.Synchronize(broadPhase, xf1, this.m_xf);
        }
      };
      b2Body.prototype.SynchronizeTransform = function() {
        this.m_xf.R.Set(this.m_sweep.a);
        var tMat = this.m_xf.R;
        var tVec = this.m_sweep.localCenter;
        this.m_xf.position.x = this.m_sweep.c.x - (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
        this.m_xf.position.y = this.m_sweep.c.y - (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
      };
      b2Body.prototype.ShouldCollide = function(other) {
        if (this.m_type != b2Body.b2_dynamicBody && other.m_type != b2Body.b2_dynamicBody) {
          return false;
        }
        for (var jn = this.m_jointList; jn; jn = jn.next) {
          if (jn.other == other) {
            if (jn.joint.m_collideConnected == false) {
              return false;
            }
          }
        }
        return true;
      };
      b2Body.prototype.Advance = function(t) {
        if (t === void 0) t = 0;
        this.m_sweep.Advance(t);
        this.m_sweep.c.SetV(this.m_sweep.c0);
        this.m_sweep.a = this.m_sweep.a0;
        this.SynchronizeTransform();
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.b2Body.s_xf1 = new b2Transform();
        Box2D.Dynamics.b2Body.e_islandFlag = 1;
        Box2D.Dynamics.b2Body.e_awakeFlag = 2;
        Box2D.Dynamics.b2Body.e_allowSleepFlag = 4;
        Box2D.Dynamics.b2Body.e_bulletFlag = 8;
        Box2D.Dynamics.b2Body.e_fixedRotationFlag = 16;
        Box2D.Dynamics.b2Body.e_activeFlag = 32;
        Box2D.Dynamics.b2Body.b2_staticBody = 0;
        Box2D.Dynamics.b2Body.b2_kinematicBody = 1;
        Box2D.Dynamics.b2Body.b2_dynamicBody = 2;
      });
      b2BodyDef.b2BodyDef = function() {
        this.position = new b2Vec2();
        this.linearVelocity = new b2Vec2();
      };
      b2BodyDef.prototype.b2BodyDef = function() {
        this.userData = null;
        this.position.Set(0, 0);
        this.angle = 0;
        this.linearVelocity.Set(0, 0);
        this.angularVelocity = 0;
        this.linearDamping = 0;
        this.angularDamping = 0;
        this.allowSleep = true;
        this.awake = true;
        this.fixedRotation = false;
        this.bullet = false;
        this.type = b2Body.b2_staticBody;
        this.active = true;
        this.inertiaScale = 1;
      };
      b2ContactFilter.b2ContactFilter = function() {
      };
      b2ContactFilter.prototype.ShouldCollide = function(fixtureA, fixtureB) {
        var filter1 = fixtureA.GetFilterData();
        var filter2 = fixtureB.GetFilterData();
        if (filter1.groupIndex == filter2.groupIndex && filter1.groupIndex != 0) {
          return filter1.groupIndex > 0;
        }
        var collide = (filter1.maskBits & filter2.categoryBits) != 0 && (filter1.categoryBits & filter2.maskBits) != 0;
        return collide;
      };
      b2ContactFilter.prototype.RayCollide = function(userData, fixture) {
        if (!userData) return true;
        return this.ShouldCollide(userData instanceof b2Fixture ? userData : null, fixture);
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.b2ContactFilter.b2_defaultFilter = new b2ContactFilter();
      });
      b2ContactImpulse.b2ContactImpulse = function() {
        this.normalImpulses = new Vector_a2j_Number(b2Settings.b2_maxManifoldPoints);
        this.tangentImpulses = new Vector_a2j_Number(b2Settings.b2_maxManifoldPoints);
      };
      b2ContactListener.b2ContactListener = function() {
      };
      b2ContactListener.prototype.BeginContact = function(contact) {
      };
      b2ContactListener.prototype.EndContact = function(contact) {
      };
      b2ContactListener.prototype.PreSolve = function(contact, oldManifold) {
      };
      b2ContactListener.prototype.PostSolve = function(contact, impulse) {
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.b2ContactListener.b2_defaultListener = new b2ContactListener();
      });
      b2ContactManager.b2ContactManager = function() {
      };
      b2ContactManager.prototype.b2ContactManager = function() {
        this.m_world = null;
        this.m_contactCount = 0;
        this.m_contactFilter = b2ContactFilter.b2_defaultFilter;
        this.m_contactListener = b2ContactListener.b2_defaultListener;
        this.m_contactFactory = new b2ContactFactory(this.m_allocator);
        this.m_broadPhase = new b2DynamicTreeBroadPhase();
      };
      b2ContactManager.prototype.AddPair = function(proxyUserDataA, proxyUserDataB) {
        var fixtureA = proxyUserDataA instanceof b2Fixture ? proxyUserDataA : null;
        var fixtureB = proxyUserDataB instanceof b2Fixture ? proxyUserDataB : null;
        var bodyA = fixtureA.GetBody();
        var bodyB = fixtureB.GetBody();
        if (bodyA == bodyB) return;
        var edge = bodyB.GetContactList();
        while (edge) {
          if (edge.other == bodyA) {
            var fA = edge.contact.GetFixtureA();
            var fB = edge.contact.GetFixtureB();
            if (fA == fixtureA && fB == fixtureB) return;
            if (fA == fixtureB && fB == fixtureA) return;
          }
          edge = edge.next;
        }
        if (bodyB.ShouldCollide(bodyA) == false) {
          return;
        }
        if (this.m_contactFilter.ShouldCollide(fixtureA, fixtureB) == false) {
          return;
        }
        var c = this.m_contactFactory.Create(fixtureA, fixtureB);
        fixtureA = c.GetFixtureA();
        fixtureB = c.GetFixtureB();
        bodyA = fixtureA.m_body;
        bodyB = fixtureB.m_body;
        c.m_prev = null;
        c.m_next = this.m_world.m_contactList;
        if (this.m_world.m_contactList != null) {
          this.m_world.m_contactList.m_prev = c;
        }
        this.m_world.m_contactList = c;
        c.m_nodeA.contact = c;
        c.m_nodeA.other = bodyB;
        c.m_nodeA.prev = null;
        c.m_nodeA.next = bodyA.m_contactList;
        if (bodyA.m_contactList != null) {
          bodyA.m_contactList.prev = c.m_nodeA;
        }
        bodyA.m_contactList = c.m_nodeA;
        c.m_nodeB.contact = c;
        c.m_nodeB.other = bodyA;
        c.m_nodeB.prev = null;
        c.m_nodeB.next = bodyB.m_contactList;
        if (bodyB.m_contactList != null) {
          bodyB.m_contactList.prev = c.m_nodeB;
        }
        bodyB.m_contactList = c.m_nodeB;
        ++this.m_world.m_contactCount;
        return;
      };
      b2ContactManager.prototype.FindNewContacts = function() {
        this.m_broadPhase.UpdatePairs(Box2D.generateCallback(this, this.AddPair));
      };
      b2ContactManager.prototype.Destroy = function(c) {
        var fixtureA = c.GetFixtureA();
        var fixtureB = c.GetFixtureB();
        var bodyA = fixtureA.GetBody();
        var bodyB = fixtureB.GetBody();
        if (c.IsTouching()) {
          this.m_contactListener.EndContact(c);
        }
        if (c.m_prev) {
          c.m_prev.m_next = c.m_next;
        }
        if (c.m_next) {
          c.m_next.m_prev = c.m_prev;
        }
        if (c == this.m_world.m_contactList) {
          this.m_world.m_contactList = c.m_next;
        }
        if (c.m_nodeA.prev) {
          c.m_nodeA.prev.next = c.m_nodeA.next;
        }
        if (c.m_nodeA.next) {
          c.m_nodeA.next.prev = c.m_nodeA.prev;
        }
        if (c.m_nodeA == bodyA.m_contactList) {
          bodyA.m_contactList = c.m_nodeA.next;
        }
        if (c.m_nodeB.prev) {
          c.m_nodeB.prev.next = c.m_nodeB.next;
        }
        if (c.m_nodeB.next) {
          c.m_nodeB.next.prev = c.m_nodeB.prev;
        }
        if (c.m_nodeB == bodyB.m_contactList) {
          bodyB.m_contactList = c.m_nodeB.next;
        }
        this.m_contactFactory.Destroy(c);
        --this.m_contactCount;
      };
      b2ContactManager.prototype.Collide = function() {
        var c = this.m_world.m_contactList;
        while (c) {
          var fixtureA = c.GetFixtureA();
          var fixtureB = c.GetFixtureB();
          var bodyA = fixtureA.GetBody();
          var bodyB = fixtureB.GetBody();
          if (bodyA.IsAwake() == false && bodyB.IsAwake() == false) {
            c = c.GetNext();
            continue;
          }
          if (c.m_flags & b2Contact.e_filterFlag) {
            if (bodyB.ShouldCollide(bodyA) == false) {
              var cNuke = c;
              c = cNuke.GetNext();
              this.Destroy(cNuke);
              continue;
            }
            if (this.m_contactFilter.ShouldCollide(fixtureA, fixtureB) == false) {
              cNuke = c;
              c = cNuke.GetNext();
              this.Destroy(cNuke);
              continue;
            }
            c.m_flags &= ~b2Contact.e_filterFlag;
          }
          var proxyA = fixtureA.m_proxy;
          var proxyB = fixtureB.m_proxy;
          var overlap = this.m_broadPhase.TestOverlap(proxyA, proxyB);
          if (overlap == false) {
            cNuke = c;
            c = cNuke.GetNext();
            this.Destroy(cNuke);
            continue;
          }
          c.Update(this.m_contactListener);
          c = c.GetNext();
        }
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.b2ContactManager.s_evalCP = new b2ContactPoint();
      });
      b2DebugDraw.b2DebugDraw = function() {
      };
      b2DebugDraw.prototype.b2DebugDraw = function() {
      };
      b2DebugDraw.prototype.SetFlags = function(flags) {
        if (flags === void 0) flags = 0;
      };
      b2DebugDraw.prototype.GetFlags = function() {
      };
      b2DebugDraw.prototype.AppendFlags = function(flags) {
        if (flags === void 0) flags = 0;
      };
      b2DebugDraw.prototype.ClearFlags = function(flags) {
        if (flags === void 0) flags = 0;
      };
      b2DebugDraw.prototype.SetSprite = function(sprite) {
      };
      b2DebugDraw.prototype.GetSprite = function() {
      };
      b2DebugDraw.prototype.SetDrawScale = function(drawScale) {
        if (drawScale === void 0) drawScale = 0;
      };
      b2DebugDraw.prototype.GetDrawScale = function() {
      };
      b2DebugDraw.prototype.SetLineThickness = function(lineThickness) {
        if (lineThickness === void 0) lineThickness = 0;
      };
      b2DebugDraw.prototype.GetLineThickness = function() {
      };
      b2DebugDraw.prototype.SetAlpha = function(alpha) {
        if (alpha === void 0) alpha = 0;
      };
      b2DebugDraw.prototype.GetAlpha = function() {
      };
      b2DebugDraw.prototype.SetFillAlpha = function(alpha) {
        if (alpha === void 0) alpha = 0;
      };
      b2DebugDraw.prototype.GetFillAlpha = function() {
      };
      b2DebugDraw.prototype.SetXFormScale = function(xformScale) {
        if (xformScale === void 0) xformScale = 0;
      };
      b2DebugDraw.prototype.GetXFormScale = function() {
      };
      b2DebugDraw.prototype.DrawPolygon = function(vertices, vertexCount, color) {
        if (vertexCount === void 0) vertexCount = 0;
      };
      b2DebugDraw.prototype.DrawSolidPolygon = function(vertices, vertexCount, color) {
        if (vertexCount === void 0) vertexCount = 0;
      };
      b2DebugDraw.prototype.DrawCircle = function(center, radius, color) {
        if (radius === void 0) radius = 0;
      };
      b2DebugDraw.prototype.DrawSolidCircle = function(center, radius, axis, color) {
        if (radius === void 0) radius = 0;
      };
      b2DebugDraw.prototype.DrawSegment = function(p1, p2, color) {
      };
      b2DebugDraw.prototype.DrawTransform = function(xf) {
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.b2DebugDraw.e_shapeBit = 1;
        Box2D.Dynamics.b2DebugDraw.e_jointBit = 2;
        Box2D.Dynamics.b2DebugDraw.e_aabbBit = 4;
        Box2D.Dynamics.b2DebugDraw.e_pairBit = 8;
        Box2D.Dynamics.b2DebugDraw.e_centerOfMassBit = 16;
        Box2D.Dynamics.b2DebugDraw.e_controllerBit = 32;
      });
      b2DestructionListener.b2DestructionListener = function() {
      };
      b2DestructionListener.prototype.SayGoodbyeJoint = function(joint) {
      };
      b2DestructionListener.prototype.SayGoodbyeFixture = function(fixture) {
      };
      b2FilterData.b2FilterData = function() {
        this.categoryBits = 1;
        this.maskBits = 65535;
        this.groupIndex = 0;
      };
      b2FilterData.prototype.Copy = function() {
        var copy = new b2FilterData();
        copy.categoryBits = this.categoryBits;
        copy.maskBits = this.maskBits;
        copy.groupIndex = this.groupIndex;
        return copy;
      };
      b2Fixture.b2Fixture = function() {
        this.m_filter = new b2FilterData();
      };
      b2Fixture.prototype.GetType = function() {
        return this.m_shape.GetType();
      };
      b2Fixture.prototype.GetShape = function() {
        return this.m_shape;
      };
      b2Fixture.prototype.SetSensor = function(sensor) {
        if (this.m_isSensor == sensor) return;
        this.m_isSensor = sensor;
        if (this.m_body == null) return;
        var edge = this.m_body.GetContactList();
        while (edge) {
          var contact = edge.contact;
          var fixtureA = contact.GetFixtureA();
          var fixtureB = contact.GetFixtureB();
          if (fixtureA == this || fixtureB == this) contact.SetSensor(fixtureA.IsSensor() || fixtureB.IsSensor());
          edge = edge.next;
        }
      };
      b2Fixture.prototype.IsSensor = function() {
        return this.m_isSensor;
      };
      b2Fixture.prototype.SetFilterData = function(filter) {
        this.m_filter = filter.Copy();
        if (this.m_body) return;
        var edge = this.m_body.GetContactList();
        while (edge) {
          var contact = edge.contact;
          var fixtureA = contact.GetFixtureA();
          var fixtureB = contact.GetFixtureB();
          if (fixtureA == this || fixtureB == this) contact.FlagForFiltering();
          edge = edge.next;
        }
      };
      b2Fixture.prototype.GetFilterData = function() {
        return this.m_filter.Copy();
      };
      b2Fixture.prototype.GetBody = function() {
        return this.m_body;
      };
      b2Fixture.prototype.GetNext = function() {
        return this.m_next;
      };
      b2Fixture.prototype.GetUserData = function() {
        return this.m_userData;
      };
      b2Fixture.prototype.SetUserData = function(data) {
        this.m_userData = data;
      };
      b2Fixture.prototype.TestPoint = function(p) {
        return this.m_shape.TestPoint(this.m_body.GetTransform(), p);
      };
      b2Fixture.prototype.RayCast = function(output, input) {
        return this.m_shape.RayCast(output, input, this.m_body.GetTransform());
      };
      b2Fixture.prototype.GetMassData = function(massData) {
        if (massData === void 0) massData = null;
        if (massData == null) {
          massData = new b2MassData();
        }
        this.m_shape.ComputeMass(massData, this.m_density);
        return massData;
      };
      b2Fixture.prototype.SetDensity = function(density) {
        if (density === void 0) density = 0;
        this.m_density = density;
      };
      b2Fixture.prototype.GetDensity = function() {
        return this.m_density;
      };
      b2Fixture.prototype.GetFriction = function() {
        return this.m_friction;
      };
      b2Fixture.prototype.SetFriction = function(friction) {
        if (friction === void 0) friction = 0;
        this.m_friction = friction;
      };
      b2Fixture.prototype.GetRestitution = function() {
        return this.m_restitution;
      };
      b2Fixture.prototype.SetRestitution = function(restitution) {
        if (restitution === void 0) restitution = 0;
        this.m_restitution = restitution;
      };
      b2Fixture.prototype.GetAABB = function() {
        return this.m_aabb;
      };
      b2Fixture.prototype.b2Fixture = function() {
        this.m_aabb = new b2AABB();
        this.m_userData = null;
        this.m_body = null;
        this.m_next = null;
        this.m_shape = null;
        this.m_density = 0;
        this.m_friction = 0;
        this.m_restitution = 0;
      };
      b2Fixture.prototype.Create = function(body, xf, def) {
        this.m_userData = def.userData;
        this.m_friction = def.friction;
        this.m_restitution = def.restitution;
        this.m_body = body;
        this.m_next = null;
        this.m_filter = def.filter.Copy();
        this.m_isSensor = def.isSensor;
        this.m_shape = def.shape.Copy();
        this.m_density = def.density;
      };
      b2Fixture.prototype.Destroy = function() {
        this.m_shape = null;
      };
      b2Fixture.prototype.CreateProxy = function(broadPhase, xf) {
        this.m_shape.ComputeAABB(this.m_aabb, xf);
        this.m_proxy = broadPhase.CreateProxy(this.m_aabb, this);
      };
      b2Fixture.prototype.DestroyProxy = function(broadPhase) {
        if (this.m_proxy == null) {
          return;
        }
        broadPhase.DestroyProxy(this.m_proxy);
        this.m_proxy = null;
      };
      b2Fixture.prototype.Synchronize = function(broadPhase, transform1, transform2) {
        if (!this.m_proxy) return;
        var aabb1 = new b2AABB();
        var aabb2 = new b2AABB();
        this.m_shape.ComputeAABB(aabb1, transform1);
        this.m_shape.ComputeAABB(aabb2, transform2);
        this.m_aabb.Combine(aabb1, aabb2);
        var displacement = b2Math.SubtractVV(transform2.position, transform1.position);
        broadPhase.MoveProxy(this.m_proxy, this.m_aabb, displacement);
      };
      b2FixtureDef.b2FixtureDef = function() {
        this.filter = new b2FilterData();
      };
      b2FixtureDef.prototype.b2FixtureDef = function() {
        this.shape = null;
        this.userData = null;
        this.friction = 0.2;
        this.restitution = 0;
        this.density = 0;
        this.filter.categoryBits = 1;
        this.filter.maskBits = 65535;
        this.filter.groupIndex = 0;
        this.isSensor = false;
      };
      b2Island.b2Island = function() {
      };
      b2Island.prototype.b2Island = function() {
        this.m_bodies = new Vector();
        this.m_contacts = new Vector();
        this.m_joints = new Vector();
      };
      b2Island.prototype.Initialize = function(bodyCapacity, contactCapacity, jointCapacity, allocator, listener, contactSolver) {
        if (bodyCapacity === void 0) bodyCapacity = 0;
        if (contactCapacity === void 0) contactCapacity = 0;
        if (jointCapacity === void 0) jointCapacity = 0;
        var i2 = 0;
        this.m_bodyCapacity = bodyCapacity;
        this.m_contactCapacity = contactCapacity;
        this.m_jointCapacity = jointCapacity;
        this.m_bodyCount = 0;
        this.m_contactCount = 0;
        this.m_jointCount = 0;
        this.m_allocator = allocator;
        this.m_listener = listener;
        this.m_contactSolver = contactSolver;
        for (i2 = this.m_bodies.length; i2 < bodyCapacity; i2++)
          this.m_bodies[i2] = null;
        for (i2 = this.m_contacts.length; i2 < contactCapacity; i2++)
          this.m_contacts[i2] = null;
        for (i2 = this.m_joints.length; i2 < jointCapacity; i2++)
          this.m_joints[i2] = null;
      };
      b2Island.prototype.Clear = function() {
        this.m_bodyCount = 0;
        this.m_contactCount = 0;
        this.m_jointCount = 0;
      };
      b2Island.prototype.Solve = function(step, gravity, allowSleep) {
        var i2 = 0;
        var j = 0;
        var b;
        var joint;
        for (i2 = 0; i2 < this.m_bodyCount; ++i2) {
          b = this.m_bodies[i2];
          if (b.GetType() != b2Body.b2_dynamicBody) continue;
          b.m_linearVelocity.x += step.dt * (gravity.x + b.m_invMass * b.m_force.x);
          b.m_linearVelocity.y += step.dt * (gravity.y + b.m_invMass * b.m_force.y);
          b.m_angularVelocity += step.dt * b.m_invI * b.m_torque;
          b.m_linearVelocity.Multiply(b2Math.Clamp(1 - step.dt * b.m_linearDamping, 0, 1));
          b.m_angularVelocity *= b2Math.Clamp(1 - step.dt * b.m_angularDamping, 0, 1);
        }
        this.m_contactSolver.Initialize(step, this.m_contacts, this.m_contactCount, this.m_allocator);
        var contactSolver = this.m_contactSolver;
        contactSolver.InitVelocityConstraints(step);
        for (i2 = 0; i2 < this.m_jointCount; ++i2) {
          joint = this.m_joints[i2];
          joint.InitVelocityConstraints(step);
        }
        for (i2 = 0; i2 < step.velocityIterations; ++i2) {
          for (j = 0; j < this.m_jointCount; ++j) {
            joint = this.m_joints[j];
            joint.SolveVelocityConstraints(step);
          }
          contactSolver.SolveVelocityConstraints();
        }
        for (i2 = 0; i2 < this.m_jointCount; ++i2) {
          joint = this.m_joints[i2];
          joint.FinalizeVelocityConstraints();
        }
        contactSolver.FinalizeVelocityConstraints();
        for (i2 = 0; i2 < this.m_bodyCount; ++i2) {
          b = this.m_bodies[i2];
          if (b.GetType() == b2Body.b2_staticBody) continue;
          var translationX = step.dt * b.m_linearVelocity.x;
          var translationY = step.dt * b.m_linearVelocity.y;
          if (translationX * translationX + translationY * translationY > b2Settings.b2_maxTranslationSquared) {
            b.m_linearVelocity.Normalize();
            b.m_linearVelocity.x *= b2Settings.b2_maxTranslation * step.inv_dt;
            b.m_linearVelocity.y *= b2Settings.b2_maxTranslation * step.inv_dt;
          }
          var rotation = step.dt * b.m_angularVelocity;
          if (rotation * rotation > b2Settings.b2_maxRotationSquared) {
            if (b.m_angularVelocity < 0) {
              b.m_angularVelocity = -b2Settings.b2_maxRotation * step.inv_dt;
            } else {
              b.m_angularVelocity = b2Settings.b2_maxRotation * step.inv_dt;
            }
          }
          b.m_sweep.c0.SetV(b.m_sweep.c);
          b.m_sweep.a0 = b.m_sweep.a;
          b.m_sweep.c.x += step.dt * b.m_linearVelocity.x;
          b.m_sweep.c.y += step.dt * b.m_linearVelocity.y;
          b.m_sweep.a += step.dt * b.m_angularVelocity;
          b.SynchronizeTransform();
        }
        for (i2 = 0; i2 < step.positionIterations; ++i2) {
          var contactsOkay = contactSolver.SolvePositionConstraints(b2Settings.b2_contactBaumgarte);
          var jointsOkay = true;
          for (j = 0; j < this.m_jointCount; ++j) {
            joint = this.m_joints[j];
            var jointOkay = joint.SolvePositionConstraints(b2Settings.b2_contactBaumgarte);
            jointsOkay = jointsOkay && jointOkay;
          }
          if (contactsOkay && jointsOkay) {
            break;
          }
        }
        this.Report(contactSolver.m_constraints);
        if (allowSleep) {
          var minSleepTime = Number.MAX_VALUE;
          var linTolSqr = b2Settings.b2_linearSleepTolerance * b2Settings.b2_linearSleepTolerance;
          var angTolSqr = b2Settings.b2_angularSleepTolerance * b2Settings.b2_angularSleepTolerance;
          for (i2 = 0; i2 < this.m_bodyCount; ++i2) {
            b = this.m_bodies[i2];
            if (b.GetType() == b2Body.b2_staticBody) {
              continue;
            }
            if ((b.m_flags & b2Body.e_allowSleepFlag) == 0) {
              b.m_sleepTime = 0;
              minSleepTime = 0;
            }
            if ((b.m_flags & b2Body.e_allowSleepFlag) == 0 || b.m_angularVelocity * b.m_angularVelocity > angTolSqr || b2Math.Dot(b.m_linearVelocity, b.m_linearVelocity) > linTolSqr) {
              b.m_sleepTime = 0;
              minSleepTime = 0;
            } else {
              b.m_sleepTime += step.dt;
              minSleepTime = b2Math.Min(minSleepTime, b.m_sleepTime);
            }
          }
          if (minSleepTime >= b2Settings.b2_timeToSleep) {
            for (i2 = 0; i2 < this.m_bodyCount; ++i2) {
              b = this.m_bodies[i2];
              b.SetAwake(false);
            }
          }
        }
      };
      b2Island.prototype.SolveTOI = function(subStep) {
        var i2 = 0;
        var j = 0;
        this.m_contactSolver.Initialize(subStep, this.m_contacts, this.m_contactCount, this.m_allocator);
        var contactSolver = this.m_contactSolver;
        for (i2 = 0; i2 < this.m_jointCount; ++i2) {
          this.m_joints[i2].InitVelocityConstraints(subStep);
        }
        for (i2 = 0; i2 < subStep.velocityIterations; ++i2) {
          contactSolver.SolveVelocityConstraints();
          for (j = 0; j < this.m_jointCount; ++j) {
            this.m_joints[j].SolveVelocityConstraints(subStep);
          }
        }
        for (i2 = 0; i2 < this.m_bodyCount; ++i2) {
          var b = this.m_bodies[i2];
          if (b.GetType() == b2Body.b2_staticBody) continue;
          var translationX = subStep.dt * b.m_linearVelocity.x;
          var translationY = subStep.dt * b.m_linearVelocity.y;
          if (translationX * translationX + translationY * translationY > b2Settings.b2_maxTranslationSquared) {
            b.m_linearVelocity.Normalize();
            b.m_linearVelocity.x *= b2Settings.b2_maxTranslation * subStep.inv_dt;
            b.m_linearVelocity.y *= b2Settings.b2_maxTranslation * subStep.inv_dt;
          }
          var rotation = subStep.dt * b.m_angularVelocity;
          if (rotation * rotation > b2Settings.b2_maxRotationSquared) {
            if (b.m_angularVelocity < 0) {
              b.m_angularVelocity = -b2Settings.b2_maxRotation * subStep.inv_dt;
            } else {
              b.m_angularVelocity = b2Settings.b2_maxRotation * subStep.inv_dt;
            }
          }
          b.m_sweep.c0.SetV(b.m_sweep.c);
          b.m_sweep.a0 = b.m_sweep.a;
          b.m_sweep.c.x += subStep.dt * b.m_linearVelocity.x;
          b.m_sweep.c.y += subStep.dt * b.m_linearVelocity.y;
          b.m_sweep.a += subStep.dt * b.m_angularVelocity;
          b.SynchronizeTransform();
        }
        var k_toiBaumgarte = 0.75;
        for (i2 = 0; i2 < subStep.positionIterations; ++i2) {
          var contactsOkay = contactSolver.SolvePositionConstraints(k_toiBaumgarte);
          var jointsOkay = true;
          for (j = 0; j < this.m_jointCount; ++j) {
            var jointOkay = this.m_joints[j].SolvePositionConstraints(b2Settings.b2_contactBaumgarte);
            jointsOkay = jointsOkay && jointOkay;
          }
          if (contactsOkay && jointsOkay) {
            break;
          }
        }
        this.Report(contactSolver.m_constraints);
      };
      b2Island.prototype.Report = function(constraints) {
        if (this.m_listener == null) {
          return;
        }
        for (var i2 = 0; i2 < this.m_contactCount; ++i2) {
          var c = this.m_contacts[i2];
          var cc = constraints[i2];
          for (var j = 0; j < cc.pointCount; ++j) {
            b2Island.s_impulse.normalImpulses[j] = cc.points[j].normalImpulse;
            b2Island.s_impulse.tangentImpulses[j] = cc.points[j].tangentImpulse;
          }
          this.m_listener.PostSolve(c, b2Island.s_impulse);
        }
      };
      b2Island.prototype.AddBody = function(body) {
        body.m_islandIndex = this.m_bodyCount;
        this.m_bodies[this.m_bodyCount++] = body;
      };
      b2Island.prototype.AddContact = function(contact) {
        this.m_contacts[this.m_contactCount++] = contact;
      };
      b2Island.prototype.AddJoint = function(joint) {
        this.m_joints[this.m_jointCount++] = joint;
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.b2Island.s_impulse = new b2ContactImpulse();
      });
      b2TimeStep.b2TimeStep = function() {
      };
      b2TimeStep.prototype.Set = function(step) {
        this.dt = step.dt;
        this.inv_dt = step.inv_dt;
        this.positionIterations = step.positionIterations;
        this.velocityIterations = step.velocityIterations;
        this.warmStarting = step.warmStarting;
      };
      b2World.b2World = function() {
        this.s_stack = new Vector();
        this.m_contactManager = new b2ContactManager();
        this.m_contactSolver = new b2ContactSolver();
        this.m_island = new b2Island();
      };
      b2World.prototype.b2World = function(gravity, doSleep) {
        this.m_destructionListener = null;
        this.m_debugDraw = null;
        this.m_bodyList = null;
        this.m_contactList = null;
        this.m_jointList = null;
        this.m_controllerList = null;
        this.m_bodyCount = 0;
        this.m_contactCount = 0;
        this.m_jointCount = 0;
        this.m_controllerCount = 0;
        b2World.m_warmStarting = true;
        b2World.m_continuousPhysics = true;
        this.m_allowSleep = doSleep;
        this.m_gravity = gravity;
        this.m_inv_dt0 = 0;
        this.m_contactManager.m_world = this;
        var bd = new b2BodyDef();
        this.m_groundBody = this.CreateBody(bd);
      };
      b2World.prototype.novakReset = function() {
        this.s_stack = new Vector();
        this.m_contactManager = new b2ContactManager();
        this.m_contactSolver = new b2ContactSolver();
        this.m_island = new b2Island();
        this.m_destructionListener = null;
        this.m_debugDraw = null;
        this.m_bodyList = null;
        this.m_contactList = null;
        this.m_jointList = null;
        this.m_controllerList = null;
        this.m_bodyCount = 0;
        this.m_contactCount = 0;
        this.m_jointCount = 0;
        this.m_controllerCount = 0;
        b2World.m_continuousPhysics = true;
        this.m_inv_dt0 = 0;
        this.m_contactManager.m_world = this;
        var bd = new b2BodyDef();
        this.m_groundBody = this.CreateBody(bd);
      };
      b2World.prototype.SetDestructionListener = function(listener) {
        this.m_destructionListener = listener;
      };
      b2World.prototype.SetContactFilter = function(filter) {
        this.m_contactManager.m_contactFilter = filter;
      };
      b2World.prototype.SetContactListener = function(listener) {
        this.m_contactManager.m_contactListener = listener;
      };
      b2World.prototype.SetDebugDraw = function(debugDraw) {
        this.m_debugDraw = debugDraw;
      };
      b2World.prototype.SetBroadPhase = function(broadPhase) {
        var oldBroadPhase = this.m_contactManager.m_broadPhase;
        this.m_contactManager.m_broadPhase = broadPhase;
        for (var b = this.m_bodyList; b; b = b.m_next) {
          for (var f = b.m_fixtureList; f; f = f.m_next) {
            f.m_proxy = broadPhase.CreateProxy(oldBroadPhase.GetFatAABB(f.m_proxy), f);
          }
        }
      };
      b2World.prototype.Validate = function() {
        this.m_contactManager.m_broadPhase.Validate();
      };
      b2World.prototype.GetProxyCount = function() {
        return this.m_contactManager.m_broadPhase.GetProxyCount();
      };
      b2World.prototype.CreateBody = function(def) {
        if (this.IsLocked() == true) {
          return null;
        }
        var b = new b2Body(def, this);
        b.m_prev = null;
        b.m_next = this.m_bodyList;
        if (this.m_bodyList) {
          this.m_bodyList.m_prev = b;
        }
        this.m_bodyList = b;
        ++this.m_bodyCount;
        return b;
      };
      b2World.prototype.DestroyBody = function(b) {
        if (this.IsLocked() == true) {
          return;
        }
        var jn = b.m_jointList;
        while (jn) {
          var jn0 = jn;
          jn = jn.next;
          if (this.m_destructionListener) {
            this.m_destructionListener.SayGoodbyeJoint(jn0.joint);
          }
          this.DestroyJoint(jn0.joint);
        }
        var coe = b.m_controllerList;
        while (coe) {
          var coe0 = coe;
          coe = coe.nextController;
          coe0.controller.RemoveBody(b);
        }
        var ce = b.m_contactList;
        while (ce) {
          var ce0 = ce;
          ce = ce.next;
          this.m_contactManager.Destroy(ce0.contact);
        }
        b.m_contactList = null;
        var f = b.m_fixtureList;
        while (f) {
          var f0 = f;
          f = f.m_next;
          if (this.m_destructionListener) {
            this.m_destructionListener.SayGoodbyeFixture(f0);
          }
          f0.DestroyProxy(this.m_contactManager.m_broadPhase);
          f0.Destroy();
        }
        b.m_fixtureList = null;
        b.m_fixtureCount = 0;
        if (b.m_prev) {
          b.m_prev.m_next = b.m_next;
        }
        if (b.m_next) {
          b.m_next.m_prev = b.m_prev;
        }
        if (b == this.m_bodyList) {
          this.m_bodyList = b.m_next;
        }
        --this.m_bodyCount;
      };
      b2World.prototype.CreateJoint = function(def) {
        var j = b2Joint.Create(def, null);
        j.m_prev = null;
        j.m_next = this.m_jointList;
        if (this.m_jointList) {
          this.m_jointList.m_prev = j;
        }
        this.m_jointList = j;
        ++this.m_jointCount;
        j.m_edgeA.joint = j;
        j.m_edgeA.other = j.m_bodyB;
        j.m_edgeA.prev = null;
        j.m_edgeA.next = j.m_bodyA.m_jointList;
        if (j.m_bodyA.m_jointList) j.m_bodyA.m_jointList.prev = j.m_edgeA;
        j.m_bodyA.m_jointList = j.m_edgeA;
        j.m_edgeB.joint = j;
        j.m_edgeB.other = j.m_bodyA;
        j.m_edgeB.prev = null;
        j.m_edgeB.next = j.m_bodyB.m_jointList;
        if (j.m_bodyB.m_jointList) j.m_bodyB.m_jointList.prev = j.m_edgeB;
        j.m_bodyB.m_jointList = j.m_edgeB;
        var bodyA = def.bodyA;
        var bodyB = def.bodyB;
        if (def.collideConnected == false) {
          var edge = bodyB.GetContactList();
          while (edge) {
            if (edge.other == bodyA) {
              edge.contact.FlagForFiltering();
            }
            edge = edge.next;
          }
        }
        return j;
      };
      b2World.prototype.DestroyJoint = function(j) {
        var collideConnected = j.m_collideConnected;
        if (j.m_prev) {
          j.m_prev.m_next = j.m_next;
        }
        if (j.m_next) {
          j.m_next.m_prev = j.m_prev;
        }
        if (j == this.m_jointList) {
          this.m_jointList = j.m_next;
        }
        var bodyA = j.m_bodyA;
        var bodyB = j.m_bodyB;
        bodyA.SetAwake(true);
        bodyB.SetAwake(true);
        if (j.m_edgeA.prev) {
          j.m_edgeA.prev.next = j.m_edgeA.next;
        }
        if (j.m_edgeA.next) {
          j.m_edgeA.next.prev = j.m_edgeA.prev;
        }
        if (j.m_edgeA == bodyA.m_jointList) {
          bodyA.m_jointList = j.m_edgeA.next;
        }
        j.m_edgeA.prev = null;
        j.m_edgeA.next = null;
        if (j.m_edgeB.prev) {
          j.m_edgeB.prev.next = j.m_edgeB.next;
        }
        if (j.m_edgeB.next) {
          j.m_edgeB.next.prev = j.m_edgeB.prev;
        }
        if (j.m_edgeB == bodyB.m_jointList) {
          bodyB.m_jointList = j.m_edgeB.next;
        }
        j.m_edgeB.prev = null;
        j.m_edgeB.next = null;
        b2Joint.Destroy(j, null);
        --this.m_jointCount;
        if (collideConnected == false) {
          var edge = bodyB.GetContactList();
          while (edge) {
            if (edge.other == bodyA) {
              edge.contact.FlagForFiltering();
            }
            edge = edge.next;
          }
        }
      };
      b2World.prototype.AddController = function(c) {
        c.m_next = this.m_controllerList;
        c.m_prev = null;
        this.m_controllerList = c;
        c.m_world = this;
        this.m_controllerCount++;
        return c;
      };
      b2World.prototype.RemoveController = function(c) {
        if (c.m_prev) c.m_prev.m_next = c.m_next;
        if (c.m_next) c.m_next.m_prev = c.m_prev;
        if (this.m_controllerList == c) this.m_controllerList = c.m_next;
        this.m_controllerCount--;
      };
      b2World.prototype.CreateController = function(controller) {
        if (controller.m_world != this) throw new Error("Controller can only be a member of one world");
        controller.m_next = this.m_controllerList;
        controller.m_prev = null;
        if (this.m_controllerList) this.m_controllerList.m_prev = controller;
        this.m_controllerList = controller;
        ++this.m_controllerCount;
        controller.m_world = this;
        return controller;
      };
      b2World.prototype.DestroyController = function(controller) {
        controller.Clear();
        if (controller.m_next) controller.m_next.m_prev = controller.m_prev;
        if (controller.m_prev) controller.m_prev.m_next = controller.m_next;
        if (controller == this.m_controllerList) this.m_controllerList = controller.m_next;
        --this.m_controllerCount;
      };
      b2World.prototype.SetWarmStarting = function(flag) {
        b2World.m_warmStarting = flag;
      };
      b2World.prototype.SetContinuousPhysics = function(flag) {
        b2World.m_continuousPhysics = flag;
      };
      b2World.prototype.GetBodyCount = function() {
        return this.m_bodyCount;
      };
      b2World.prototype.GetJointCount = function() {
        return this.m_jointCount;
      };
      b2World.prototype.GetContactCount = function() {
        return this.m_contactCount;
      };
      b2World.prototype.SetGravity = function(gravity) {
        this.m_gravity = gravity;
      };
      b2World.prototype.GetGravity = function() {
        return this.m_gravity;
      };
      b2World.prototype.GetGroundBody = function() {
        return this.m_groundBody;
      };
      b2World.prototype.Step = function(dt, velocityIterations, positionIterations) {
        if (dt === void 0) dt = 0;
        if (velocityIterations === void 0) velocityIterations = 0;
        if (positionIterations === void 0) positionIterations = 0;
        if (this.m_flags & b2World.e_newFixture) {
          this.m_contactManager.FindNewContacts();
          this.m_flags &= ~b2World.e_newFixture;
        }
        this.m_flags |= b2World.e_locked;
        var step = b2World.s_timestep2;
        step.dt = dt;
        step.velocityIterations = velocityIterations;
        step.positionIterations = positionIterations;
        if (dt > 0) {
          step.inv_dt = 1 / dt;
        } else {
          step.inv_dt = 0;
        }
        step.dtRatio = this.m_inv_dt0 * dt;
        step.warmStarting = b2World.m_warmStarting;
        this.m_contactManager.Collide();
        if (step.dt > 0) {
          this.Solve(step);
        }
        if (b2World.m_continuousPhysics && step.dt > 0) {
          this.SolveTOI(step);
        }
        if (step.dt > 0) {
          this.m_inv_dt0 = step.inv_dt;
        }
        this.m_flags &= ~b2World.e_locked;
      };
      b2World.prototype.ClearForces = function() {
        for (var body = this.m_bodyList; body; body = body.m_next) {
          body.m_force.SetZero();
          body.m_torque = 0;
        }
      };
      b2World.prototype.DrawDebugData = function() {
        if (this.m_debugDraw == null) {
          return;
        }
        this.m_debugDraw.m_sprite.graphics.clear();
        var flags = this.m_debugDraw.GetFlags();
        var i2 = 0;
        var b;
        var f;
        var s;
        var j;
        var bp;
        var invQ = new b2Vec2();
        var x1 = new b2Vec2();
        var x2 = new b2Vec2();
        var xf;
        var b1 = new b2AABB();
        var b2 = new b2AABB();
        var vs = [new b2Vec2(), new b2Vec2(), new b2Vec2(), new b2Vec2()];
        var color = new b2Color(0, 0, 0);
        if (flags & b2DebugDraw.e_shapeBit) {
          for (b = this.m_bodyList; b; b = b.m_next) {
            xf = b.m_xf;
            for (f = b.GetFixtureList(); f; f = f.m_next) {
              s = f.GetShape();
              if (b.IsActive() == false) {
                color.Set(0.5, 0.5, 0.3);
                this.DrawShape(s, xf, color);
              } else if (b.GetType() == b2Body.b2_staticBody) {
                color.Set(0.5, 0.9, 0.5);
                this.DrawShape(s, xf, color);
              } else if (b.GetType() == b2Body.b2_kinematicBody) {
                color.Set(0.5, 0.5, 0.9);
                this.DrawShape(s, xf, color);
              } else if (b.IsAwake() == false) {
                color.Set(0.6, 0.6, 0.6);
                this.DrawShape(s, xf, color);
              } else {
                color.Set(0.9, 0.7, 0.7);
                this.DrawShape(s, xf, color);
              }
            }
          }
        }
        if (flags & b2DebugDraw.e_jointBit) {
          for (j = this.m_jointList; j; j = j.m_next) {
            this.DrawJoint(j);
          }
        }
        if (flags & b2DebugDraw.e_controllerBit) {
          for (var c = this.m_controllerList; c; c = c.m_next) {
            c.Draw(this.m_debugDraw);
          }
        }
        if (flags & b2DebugDraw.e_pairBit) {
          color.Set(0.3, 0.9, 0.9);
          for (var contact = this.m_contactManager.m_contactList; contact; contact = contact.GetNext()) {
            var fixtureA = contact.GetFixtureA();
            var fixtureB = contact.GetFixtureB();
            var cA = fixtureA.GetAABB().GetCenter();
            var cB = fixtureB.GetAABB().GetCenter();
            this.m_debugDraw.DrawSegment(cA, cB, color);
          }
        }
        if (flags & b2DebugDraw.e_aabbBit) {
          bp = this.m_contactManager.m_broadPhase;
          vs = [new b2Vec2(), new b2Vec2(), new b2Vec2(), new b2Vec2()];
          for (b = this.m_bodyList; b; b = b.GetNext()) {
            if (b.IsActive() == false) {
              continue;
            }
            for (f = b.GetFixtureList(); f; f = f.GetNext()) {
              var aabb = bp.GetFatAABB(f.m_proxy);
              vs[0].Set(aabb.lowerBound.x, aabb.lowerBound.y);
              vs[1].Set(aabb.upperBound.x, aabb.lowerBound.y);
              vs[2].Set(aabb.upperBound.x, aabb.upperBound.y);
              vs[3].Set(aabb.lowerBound.x, aabb.upperBound.y);
              this.m_debugDraw.DrawPolygon(vs, 4, color);
            }
          }
        }
        if (flags & b2DebugDraw.e_centerOfMassBit) {
          for (b = this.m_bodyList; b; b = b.m_next) {
            xf = b2World.s_xf;
            xf.R = b.m_xf.R;
            xf.position = b.GetWorldCenter();
            this.m_debugDraw.DrawTransform(xf);
          }
        }
      };
      b2World.prototype.QueryAABB = function(callback, aabb) {
        var __this = this;
        var broadPhase = __this.m_contactManager.m_broadPhase;
        function WorldQueryWrapper(proxy) {
          return callback(broadPhase.GetUserData(proxy));
        }
        ;
        broadPhase.Query(WorldQueryWrapper, aabb);
      };
      b2World.prototype.QueryShape = function(callback, shape, transform) {
        var __this = this;
        if (transform === void 0) transform = null;
        if (transform == null) {
          transform = new b2Transform();
          transform.SetIdentity();
        }
        var broadPhase = __this.m_contactManager.m_broadPhase;
        function WorldQueryWrapper(proxy) {
          var fixture = broadPhase.GetUserData(proxy) instanceof b2Fixture ? broadPhase.GetUserData(proxy) : null;
          if (b2Shape.TestOverlap(shape, transform, fixture.GetShape(), fixture.GetBody().GetTransform())) return callback(fixture);
          return true;
        }
        ;
        var aabb = new b2AABB();
        shape.ComputeAABB(aabb, transform);
        broadPhase.Query(WorldQueryWrapper, aabb);
      };
      b2World.prototype.QueryPoint = function(callback, p) {
        var __this = this;
        var broadPhase = __this.m_contactManager.m_broadPhase;
        function WorldQueryWrapper(proxy) {
          var fixture = broadPhase.GetUserData(proxy) instanceof b2Fixture ? broadPhase.GetUserData(proxy) : null;
          if (fixture.TestPoint(p)) return callback(fixture);
          return true;
        }
        ;
        var aabb = new b2AABB();
        aabb.lowerBound.Set(p.x - b2Settings.b2_linearSlop, p.y - b2Settings.b2_linearSlop);
        aabb.upperBound.Set(p.x + b2Settings.b2_linearSlop, p.y + b2Settings.b2_linearSlop);
        broadPhase.Query(WorldQueryWrapper, aabb);
      };
      b2World.prototype.RayCast = function(callback, point1, point2) {
        var __this = this;
        var broadPhase = __this.m_contactManager.m_broadPhase;
        var output = new b2RayCastOutput();
        function RayCastWrapper(input2, proxy) {
          var userData = broadPhase.GetUserData(proxy);
          var fixture = userData instanceof b2Fixture ? userData : null;
          var hit = fixture.RayCast(output, input2);
          if (hit) {
            var fraction = output.fraction;
            var point3 = new b2Vec2((1 - fraction) * point1.x + fraction * point2.x, (1 - fraction) * point1.y + fraction * point2.y);
            return callback(fixture, point3, output.normal, fraction);
          }
          return input2.maxFraction;
        }
        ;
        var input = new b2RayCastInput(point1, point2);
        broadPhase.RayCast(RayCastWrapper, input);
      };
      b2World.prototype.RayCastOne = function(point1, point2) {
        var __this = this;
        var result;
        function RayCastOneWrapper(fixture, point3, normal, fraction) {
          if (fraction === void 0) fraction = 0;
          result = fixture;
          return fraction;
        }
        ;
        __this.RayCast(RayCastOneWrapper, point1, point2);
        return result;
      };
      b2World.prototype.RayCastAll = function(point1, point2) {
        var __this = this;
        var result = new Vector();
        function RayCastAllWrapper(fixture, point3, normal, fraction) {
          if (fraction === void 0) fraction = 0;
          result[result.length] = fixture;
          return 1;
        }
        ;
        __this.RayCast(RayCastAllWrapper, point1, point2);
        return result;
      };
      b2World.prototype.GetBodyList = function() {
        return this.m_bodyList;
      };
      b2World.prototype.GetJointList = function() {
        return this.m_jointList;
      };
      b2World.prototype.GetContactList = function() {
        return this.m_contactList;
      };
      b2World.prototype.IsLocked = function() {
        return (this.m_flags & b2World.e_locked) > 0;
      };
      b2World.prototype.Solve = function(step) {
        var b;
        for (var controller = this.m_controllerList; controller; controller = controller.m_next) {
          controller.Step(step);
        }
        var island = this.m_island;
        island.Initialize(this.m_bodyCount, this.m_contactCount, this.m_jointCount, null, this.m_contactManager.m_contactListener, this.m_contactSolver);
        for (b = this.m_bodyList; b; b = b.m_next) {
          b.m_flags &= ~b2Body.e_islandFlag;
        }
        for (var c = this.m_contactList; c; c = c.m_next) {
          c.m_flags &= ~b2Contact.e_islandFlag;
        }
        for (var j = this.m_jointList; j; j = j.m_next) {
          j.m_islandFlag = false;
        }
        var stackSize = parseInt(this.m_bodyCount);
        var stack = this.s_stack;
        for (var seed = this.m_bodyList; seed; seed = seed.m_next) {
          if (seed.m_flags & b2Body.e_islandFlag) {
            continue;
          }
          if (seed.IsAwake() == false || seed.IsActive() == false) {
            continue;
          }
          if (seed.GetType() == b2Body.b2_staticBody) {
            continue;
          }
          island.Clear();
          var stackCount = 0;
          stack[stackCount++] = seed;
          seed.m_flags |= b2Body.e_islandFlag;
          while (stackCount > 0) {
            b = stack[--stackCount];
            island.AddBody(b);
            if (b.IsAwake() == false) {
              b.SetAwake(true);
            }
            if (b.GetType() == b2Body.b2_staticBody) {
              continue;
            }
            var other;
            for (var ce = b.m_contactList; ce; ce = ce.next) {
              if (ce.contact.m_flags & b2Contact.e_islandFlag) {
                continue;
              }
              if (ce.contact.IsSensor() == true || ce.contact.IsEnabled() == false || ce.contact.IsTouching() == false) {
                continue;
              }
              island.AddContact(ce.contact);
              ce.contact.m_flags |= b2Contact.e_islandFlag;
              other = ce.other;
              if (other.m_flags & b2Body.e_islandFlag) {
                continue;
              }
              stack[stackCount++] = other;
              other.m_flags |= b2Body.e_islandFlag;
            }
            for (var jn = b.m_jointList; jn; jn = jn.next) {
              if (jn.joint.m_islandFlag == true) {
                continue;
              }
              other = jn.other;
              if (other.IsActive() == false) {
                continue;
              }
              island.AddJoint(jn.joint);
              jn.joint.m_islandFlag = true;
              if (other.m_flags & b2Body.e_islandFlag) {
                continue;
              }
              stack[stackCount++] = other;
              other.m_flags |= b2Body.e_islandFlag;
            }
          }
          island.Solve(step, this.m_gravity, this.m_allowSleep);
          for (var i2 = 0; i2 < island.m_bodyCount; ++i2) {
            b = island.m_bodies[i2];
            if (b.GetType() == b2Body.b2_staticBody) {
              b.m_flags &= ~b2Body.e_islandFlag;
            }
          }
        }
        for (i2 = 0; i2 < stack.length; ++i2) {
          if (!stack[i2]) break;
          stack[i2] = null;
        }
        for (b = this.m_bodyList; b; b = b.m_next) {
          if (b.IsAwake() == false || b.IsActive() == false) {
            continue;
          }
          if (b.GetType() == b2Body.b2_staticBody) {
            continue;
          }
          b.SynchronizeFixtures();
        }
        this.m_contactManager.FindNewContacts();
      };
      b2World.prototype.SolveTOI = function(step) {
        var b;
        var fA;
        var fB;
        var bA;
        var bB;
        var cEdge;
        var j;
        var island = this.m_island;
        island.Initialize(this.m_bodyCount, b2Settings.b2_maxTOIContactsPerIsland, b2Settings.b2_maxTOIJointsPerIsland, null, this.m_contactManager.m_contactListener, this.m_contactSolver);
        var queue = b2World.s_queue;
        for (b = this.m_bodyList; b; b = b.m_next) {
          b.m_flags &= ~b2Body.e_islandFlag;
          b.m_sweep.t0 = 0;
        }
        var c;
        for (c = this.m_contactList; c; c = c.m_next) {
          c.m_flags &= ~(b2Contact.e_toiFlag | b2Contact.e_islandFlag);
        }
        for (j = this.m_jointList; j; j = j.m_next) {
          j.m_islandFlag = false;
        }
        var loopCount = 0;
        for (; ; ) {
          loopCount++;
          if (loopCount > 100) {
            console.log("escaping solvetoi loop");
            break;
          }
          var minContact = null;
          var minTOI = 1;
          for (c = this.m_contactList; c; c = c.m_next) {
            if (c.IsSensor() == true || c.IsEnabled() == false || c.IsContinuous() == false) {
              continue;
            }
            var toi = 1;
            if (c.m_flags & b2Contact.e_toiFlag) {
              toi = c.m_toi;
            } else {
              fA = c.m_fixtureA;
              fB = c.m_fixtureB;
              bA = fA.m_body;
              bB = fB.m_body;
              if ((bA.GetType() != b2Body.b2_dynamicBody || bA.IsAwake() == false) && (bB.GetType() != b2Body.b2_dynamicBody || bB.IsAwake() == false)) {
                continue;
              }
              var t0 = bA.m_sweep.t0;
              if (bA.m_sweep.t0 < bB.m_sweep.t0) {
                t0 = bB.m_sweep.t0;
                bA.m_sweep.Advance(t0);
              } else if (bB.m_sweep.t0 < bA.m_sweep.t0) {
                t0 = bA.m_sweep.t0;
                bB.m_sweep.Advance(t0);
              }
              toi = c.ComputeTOI(bA.m_sweep, bB.m_sweep);
              b2Settings.b2Assert(0 <= toi && toi <= 1);
              if (toi > 0 && toi < 1) {
                toi = (1 - toi) * t0 + toi;
                if (toi > 1) toi = 1;
              }
              c.m_toi = toi;
              c.m_flags |= b2Contact.e_toiFlag;
            }
            if (Number.MIN_VALUE < toi && toi < minTOI) {
              minContact = c;
              minTOI = toi;
            }
          }
          if (minContact == null || 1 - 100 * Number.MIN_VALUE < minTOI) {
            break;
          }
          fA = minContact.m_fixtureA;
          fB = minContact.m_fixtureB;
          bA = fA.m_body;
          bB = fB.m_body;
          b2World.s_backupA.Set(bA.m_sweep);
          b2World.s_backupB.Set(bB.m_sweep);
          bA.Advance(minTOI);
          bB.Advance(minTOI);
          minContact.Update(this.m_contactManager.m_contactListener);
          minContact.m_flags &= ~b2Contact.e_toiFlag;
          if (minContact.IsSensor() == true || minContact.IsEnabled() == false) {
            bA.m_sweep.Set(b2World.s_backupA);
            bB.m_sweep.Set(b2World.s_backupB);
            bA.SynchronizeTransform();
            bB.SynchronizeTransform();
            continue;
          }
          if (minContact.IsTouching() == false) {
            continue;
          }
          var seed = bA;
          if (seed.GetType() != b2Body.b2_dynamicBody) {
            seed = bB;
          }
          island.Clear();
          var queueStart = 0;
          var queueSize = 0;
          queue[queueStart + queueSize++] = seed;
          seed.m_flags |= b2Body.e_islandFlag;
          while (queueSize > 0) {
            b = queue[queueStart++];
            --queueSize;
            island.AddBody(b);
            if (b.IsAwake() == false) {
              b.SetAwake(true);
            }
            if (b.GetType() != b2Body.b2_dynamicBody) {
              continue;
            }
            for (cEdge = b.m_contactList; cEdge; cEdge = cEdge.next) {
              if (island.m_contactCount == island.m_contactCapacity) {
                break;
              }
              if (cEdge.contact.m_flags & b2Contact.e_islandFlag) {
                continue;
              }
              if (cEdge.contact.IsSensor() == true || cEdge.contact.IsEnabled() == false || cEdge.contact.IsTouching() == false) {
                continue;
              }
              island.AddContact(cEdge.contact);
              cEdge.contact.m_flags |= b2Contact.e_islandFlag;
              var other = cEdge.other;
              if (other.m_flags & b2Body.e_islandFlag) {
                continue;
              }
              if (other.GetType() != b2Body.b2_staticBody) {
                other.Advance(minTOI);
                other.SetAwake(true);
              }
              queue[queueStart + queueSize] = other;
              ++queueSize;
              other.m_flags |= b2Body.e_islandFlag;
            }
            for (var jEdge = b.m_jointList; jEdge; jEdge = jEdge.next) {
              if (island.m_jointCount == island.m_jointCapacity) continue;
              if (jEdge.joint.m_islandFlag == true) continue;
              other = jEdge.other;
              if (other.IsActive() == false) {
                continue;
              }
              island.AddJoint(jEdge.joint);
              jEdge.joint.m_islandFlag = true;
              if (other.m_flags & b2Body.e_islandFlag) continue;
              if (other.GetType() != b2Body.b2_staticBody) {
                other.Advance(minTOI);
                other.SetAwake(true);
              }
              queue[queueStart + queueSize] = other;
              ++queueSize;
              other.m_flags |= b2Body.e_islandFlag;
            }
          }
          var subStep = b2World.s_timestep;
          subStep.warmStarting = false;
          subStep.dt = (1 - minTOI) * step.dt;
          subStep.inv_dt = 1 / subStep.dt;
          subStep.dtRatio = 0;
          subStep.velocityIterations = step.velocityIterations;
          subStep.positionIterations = step.positionIterations;
          island.SolveTOI(subStep);
          var i2 = 0;
          for (i2 = 0; i2 < island.m_bodyCount; ++i2) {
            b = island.m_bodies[i2];
            b.m_flags &= ~b2Body.e_islandFlag;
            if (b.IsAwake() == false) {
              continue;
            }
            if (b.GetType() != b2Body.b2_dynamicBody) {
              continue;
            }
            b.SynchronizeFixtures();
            for (cEdge = b.m_contactList; cEdge; cEdge = cEdge.next) {
              cEdge.contact.m_flags &= ~b2Contact.e_toiFlag;
            }
          }
          for (i2 = 0; i2 < island.m_contactCount; ++i2) {
            c = island.m_contacts[i2];
            c.m_flags &= ~(b2Contact.e_toiFlag | b2Contact.e_islandFlag);
          }
          for (i2 = 0; i2 < island.m_jointCount; ++i2) {
            j = island.m_joints[i2];
            j.m_islandFlag = false;
          }
          this.m_contactManager.FindNewContacts();
        }
      };
      b2World.prototype.DrawJoint = function(joint) {
        var b1 = joint.GetBodyA();
        var b2 = joint.GetBodyB();
        var xf1 = b1.m_xf;
        var xf2 = b2.m_xf;
        var x1 = xf1.position;
        var x2 = xf2.position;
        var p1 = joint.GetAnchorA();
        var p2 = joint.GetAnchorB();
        var color = b2World.s_jointColor;
        switch (joint.m_type) {
          case b2Joint.e_distanceJoint:
            this.m_debugDraw.DrawSegment(p1, p2, color);
            break;
          case b2Joint.e_pulleyJoint:
            {
              var pulley = joint instanceof b2PulleyJoint ? joint : null;
              var s1 = pulley.GetGroundAnchorA();
              var s2 = pulley.GetGroundAnchorB();
              this.m_debugDraw.DrawSegment(s1, p1, color);
              this.m_debugDraw.DrawSegment(s2, p2, color);
              this.m_debugDraw.DrawSegment(s1, s2, color);
            }
            break;
          case b2Joint.e_mouseJoint:
            this.m_debugDraw.DrawSegment(p1, p2, color);
            break;
          default:
            if (b1 != this.m_groundBody) this.m_debugDraw.DrawSegment(x1, p1, color);
            this.m_debugDraw.DrawSegment(p1, p2, color);
            if (b2 != this.m_groundBody) this.m_debugDraw.DrawSegment(x2, p2, color);
        }
      };
      b2World.prototype.DrawShape = function(shape, xf, color) {
        switch (shape.m_type) {
          case b2Shape.e_circleShape:
            {
              var circle = shape instanceof b2CircleShape ? shape : null;
              var center = b2Math.MulX(xf, circle.m_p);
              var radius = circle.m_radius;
              var axis = xf.R.col1;
              this.m_debugDraw.DrawSolidCircle(center, radius, axis, color);
            }
            break;
          case b2Shape.e_polygonShape:
            {
              var i2 = 0;
              var poly = shape instanceof b2PolygonShape ? shape : null;
              var vertexCount = parseInt(poly.GetVertexCount());
              var localVertices = poly.GetVertices();
              var vertices = new Vector(vertexCount);
              for (i2 = 0; i2 < vertexCount; ++i2) {
                vertices[i2] = b2Math.MulX(xf, localVertices[i2]);
              }
              this.m_debugDraw.DrawSolidPolygon(vertices, vertexCount, color);
            }
            break;
          case b2Shape.e_edgeShape:
            {
              var edge = shape instanceof b2EdgeShape ? shape : null;
              this.m_debugDraw.DrawSegment(b2Math.MulX(xf, edge.GetVertex1()), b2Math.MulX(xf, edge.GetVertex2()), color);
            }
            break;
        }
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.b2World.s_timestep2 = new b2TimeStep();
        Box2D.Dynamics.b2World.s_xf = new b2Transform();
        Box2D.Dynamics.b2World.s_backupA = new b2Sweep();
        Box2D.Dynamics.b2World.s_backupB = new b2Sweep();
        Box2D.Dynamics.b2World.s_timestep = new b2TimeStep();
        Box2D.Dynamics.b2World.s_queue = new Vector();
        Box2D.Dynamics.b2World.s_jointColor = new b2Color(0.5, 0.8, 0.8);
        Box2D.Dynamics.b2World.e_newFixture = 1;
        Box2D.Dynamics.b2World.e_locked = 2;
      });
    })();
    (function() {
      var b2CircleShape = Box2D.Collision.Shapes.b2CircleShape, b2EdgeChainDef = Box2D.Collision.Shapes.b2EdgeChainDef, b2EdgeShape = Box2D.Collision.Shapes.b2EdgeShape, b2MassData = Box2D.Collision.Shapes.b2MassData, b2PolygonShape = Box2D.Collision.Shapes.b2PolygonShape, b2Shape = Box2D.Collision.Shapes.b2Shape, b2CircleContact = Box2D.Dynamics.Contacts.b2CircleContact, b2Contact = Box2D.Dynamics.Contacts.b2Contact, b2ContactConstraint = Box2D.Dynamics.Contacts.b2ContactConstraint, b2ContactConstraintPoint = Box2D.Dynamics.Contacts.b2ContactConstraintPoint, b2ContactEdge = Box2D.Dynamics.Contacts.b2ContactEdge, b2ContactFactory = Box2D.Dynamics.Contacts.b2ContactFactory, b2ContactRegister = Box2D.Dynamics.Contacts.b2ContactRegister, b2ContactResult = Box2D.Dynamics.Contacts.b2ContactResult, b2ContactSolver = Box2D.Dynamics.Contacts.b2ContactSolver, b2EdgeAndCircleContact = Box2D.Dynamics.Contacts.b2EdgeAndCircleContact, b2NullContact = Box2D.Dynamics.Contacts.b2NullContact, b2PolyAndCircleContact = Box2D.Dynamics.Contacts.b2PolyAndCircleContact, b2PolyAndEdgeContact = Box2D.Dynamics.Contacts.b2PolyAndEdgeContact, b2PolygonContact = Box2D.Dynamics.Contacts.b2PolygonContact, b2PositionSolverManifold = Box2D.Dynamics.Contacts.b2PositionSolverManifold, b2Body = Box2D.Dynamics.b2Body, b2BodyDef = Box2D.Dynamics.b2BodyDef, b2ContactFilter = Box2D.Dynamics.b2ContactFilter, b2ContactImpulse = Box2D.Dynamics.b2ContactImpulse, b2ContactListener = Box2D.Dynamics.b2ContactListener, b2ContactManager = Box2D.Dynamics.b2ContactManager, b2DebugDraw = Box2D.Dynamics.b2DebugDraw, b2DestructionListener = Box2D.Dynamics.b2DestructionListener, b2FilterData = Box2D.Dynamics.b2FilterData, b2Fixture = Box2D.Dynamics.b2Fixture, b2FixtureDef = Box2D.Dynamics.b2FixtureDef, b2Island = Box2D.Dynamics.b2Island, b2TimeStep = Box2D.Dynamics.b2TimeStep, b2World = Box2D.Dynamics.b2World, b2Color = Box2D.Common.b2Color, b2internal = Box2D.Common.b2internal, b2Settings = Box2D.Common.b2Settings, b2Mat22 = Box2D.Common.Math.b2Mat22, b2Mat33 = Box2D.Common.Math.b2Mat33, b2Math = Box2D.Common.Math.b2Math, b2Sweep = Box2D.Common.Math.b2Sweep, b2Transform = Box2D.Common.Math.b2Transform, b2Vec2 = Box2D.Common.Math.b2Vec2, b2Vec3 = Box2D.Common.Math.b2Vec3, b2AABB = Box2D.Collision.b2AABB, b2Bound = Box2D.Collision.b2Bound, b2BoundValues = Box2D.Collision.b2BoundValues, b2Collision = Box2D.Collision.b2Collision, b2ContactID = Box2D.Collision.b2ContactID, b2ContactPoint = Box2D.Collision.b2ContactPoint, b2Distance = Box2D.Collision.b2Distance, b2DistanceInput = Box2D.Collision.b2DistanceInput, b2DistanceOutput = Box2D.Collision.b2DistanceOutput, b2DistanceProxy = Box2D.Collision.b2DistanceProxy, b2DynamicTree = Box2D.Collision.b2DynamicTree, b2DynamicTreeBroadPhase = Box2D.Collision.b2DynamicTreeBroadPhase, b2DynamicTreeNode = Box2D.Collision.b2DynamicTreeNode, b2DynamicTreePair = Box2D.Collision.b2DynamicTreePair, b2Manifold = Box2D.Collision.b2Manifold, b2ManifoldPoint = Box2D.Collision.b2ManifoldPoint, b2Point = Box2D.Collision.b2Point, b2RayCastInput = Box2D.Collision.b2RayCastInput, b2RayCastOutput = Box2D.Collision.b2RayCastOutput, b2Segment = Box2D.Collision.b2Segment, b2SeparationFunction = Box2D.Collision.b2SeparationFunction, b2Simplex = Box2D.Collision.b2Simplex, b2SimplexCache = Box2D.Collision.b2SimplexCache, b2SimplexVertex = Box2D.Collision.b2SimplexVertex, b2TimeOfImpact = Box2D.Collision.b2TimeOfImpact, b2TOIInput = Box2D.Collision.b2TOIInput, b2WorldManifold = Box2D.Collision.b2WorldManifold, ClipVertex = Box2D.Collision.ClipVertex, Features = Box2D.Collision.Features, IBroadPhase = Box2D.Collision.IBroadPhase;
      Box2D.inherit(b2CircleContact, Box2D.Dynamics.Contacts.b2Contact);
      b2CircleContact.prototype.__super = Box2D.Dynamics.Contacts.b2Contact.prototype;
      b2CircleContact.b2CircleContact = function() {
        Box2D.Dynamics.Contacts.b2Contact.b2Contact.apply(this, arguments);
      };
      b2CircleContact.Create = function(allocator) {
        return new b2CircleContact();
      };
      b2CircleContact.Destroy = function(contact, allocator) {
      };
      b2CircleContact.prototype.Reset = function(fixtureA, fixtureB) {
        this.__super.Reset.call(this, fixtureA, fixtureB);
      };
      b2CircleContact.prototype.Evaluate = function() {
        var bA = this.m_fixtureA.GetBody();
        var bB = this.m_fixtureB.GetBody();
        b2Collision.CollideCircles(this.m_manifold, this.m_fixtureA.GetShape() instanceof b2CircleShape ? this.m_fixtureA.GetShape() : null, bA.m_xf, this.m_fixtureB.GetShape() instanceof b2CircleShape ? this.m_fixtureB.GetShape() : null, bB.m_xf);
      };
      b2Contact.b2Contact = function() {
        this.m_nodeA = new b2ContactEdge();
        this.m_nodeB = new b2ContactEdge();
        this.m_manifold = new b2Manifold();
        this.m_oldManifold = new b2Manifold();
      };
      b2Contact.prototype.GetManifold = function() {
        return this.m_manifold;
      };
      b2Contact.prototype.GetWorldManifold = function(worldManifold) {
        var bodyA = this.m_fixtureA.GetBody();
        var bodyB = this.m_fixtureB.GetBody();
        var shapeA = this.m_fixtureA.GetShape();
        var shapeB = this.m_fixtureB.GetShape();
        worldManifold.Initialize(this.m_manifold, bodyA.GetTransform(), shapeA.m_radius, bodyB.GetTransform(), shapeB.m_radius);
      };
      b2Contact.prototype.IsTouching = function() {
        return (this.m_flags & b2Contact.e_touchingFlag) == b2Contact.e_touchingFlag;
      };
      b2Contact.prototype.IsContinuous = function() {
        return (this.m_flags & b2Contact.e_continuousFlag) == b2Contact.e_continuousFlag;
      };
      b2Contact.prototype.SetSensor = function(sensor) {
        if (sensor) {
          this.m_flags |= b2Contact.e_sensorFlag;
        } else {
          this.m_flags &= ~b2Contact.e_sensorFlag;
        }
      };
      b2Contact.prototype.IsSensor = function() {
        return (this.m_flags & b2Contact.e_sensorFlag) == b2Contact.e_sensorFlag;
      };
      b2Contact.prototype.SetEnabled = function(flag) {
        if (flag) {
          this.m_flags |= b2Contact.e_enabledFlag;
        } else {
          this.m_flags &= ~b2Contact.e_enabledFlag;
        }
      };
      b2Contact.prototype.IsEnabled = function() {
        return (this.m_flags & b2Contact.e_enabledFlag) == b2Contact.e_enabledFlag;
      };
      b2Contact.prototype.GetNext = function() {
        return this.m_next;
      };
      b2Contact.prototype.GetFixtureA = function() {
        return this.m_fixtureA;
      };
      b2Contact.prototype.GetFixtureB = function() {
        return this.m_fixtureB;
      };
      b2Contact.prototype.FlagForFiltering = function() {
        this.m_flags |= b2Contact.e_filterFlag;
      };
      b2Contact.prototype.b2Contact = function() {
      };
      b2Contact.prototype.Reset = function(fixtureA, fixtureB) {
        if (fixtureA === void 0) fixtureA = null;
        if (fixtureB === void 0) fixtureB = null;
        this.m_flags = b2Contact.e_enabledFlag;
        if (!fixtureA || !fixtureB) {
          this.m_fixtureA = null;
          this.m_fixtureB = null;
          return;
        }
        if (fixtureA.IsSensor() || fixtureB.IsSensor()) {
          this.m_flags |= b2Contact.e_sensorFlag;
        }
        var bodyA = fixtureA.GetBody();
        var bodyB = fixtureB.GetBody();
        if (bodyA.GetType() != b2Body.b2_dynamicBody || bodyA.IsBullet() || bodyB.GetType() != b2Body.b2_dynamicBody || bodyB.IsBullet()) {
          this.m_flags |= b2Contact.e_continuousFlag;
        }
        this.m_fixtureA = fixtureA;
        this.m_fixtureB = fixtureB;
        this.m_manifold.m_pointCount = 0;
        this.m_prev = null;
        this.m_next = null;
        this.m_nodeA.contact = null;
        this.m_nodeA.prev = null;
        this.m_nodeA.next = null;
        this.m_nodeA.other = null;
        this.m_nodeB.contact = null;
        this.m_nodeB.prev = null;
        this.m_nodeB.next = null;
        this.m_nodeB.other = null;
      };
      b2Contact.prototype.Update = function(listener) {
        var tManifold = this.m_oldManifold;
        this.m_oldManifold = this.m_manifold;
        this.m_manifold = tManifold;
        this.m_flags |= b2Contact.e_enabledFlag;
        var touching = false;
        var wasTouching = (this.m_flags & b2Contact.e_touchingFlag) == b2Contact.e_touchingFlag;
        var bodyA = this.m_fixtureA.m_body;
        var bodyB = this.m_fixtureB.m_body;
        var aabbOverlap = this.m_fixtureA.m_aabb.TestOverlap(this.m_fixtureB.m_aabb);
        if (this.m_flags & b2Contact.e_sensorFlag) {
          if (aabbOverlap) {
            var shapeA = this.m_fixtureA.GetShape();
            var shapeB = this.m_fixtureB.GetShape();
            var xfA = bodyA.GetTransform();
            var xfB = bodyB.GetTransform();
            touching = b2Shape.TestOverlap(shapeA, xfA, shapeB, xfB);
          }
          this.m_manifold.m_pointCount = 0;
        } else {
          if (bodyA.GetType() != b2Body.b2_dynamicBody || bodyA.IsBullet() || bodyB.GetType() != b2Body.b2_dynamicBody || bodyB.IsBullet()) {
            this.m_flags |= b2Contact.e_continuousFlag;
          } else {
            this.m_flags &= ~b2Contact.e_continuousFlag;
          }
          if (aabbOverlap) {
            this.Evaluate();
            touching = this.m_manifold.m_pointCount > 0;
            for (var i2 = 0; i2 < this.m_manifold.m_pointCount; ++i2) {
              var mp2 = this.m_manifold.m_points[i2];
              mp2.m_normalImpulse = 0;
              mp2.m_tangentImpulse = 0;
              var id2 = mp2.m_id;
              for (var j = 0; j < this.m_oldManifold.m_pointCount; ++j) {
                var mp1 = this.m_oldManifold.m_points[j];
                if (mp1.m_id.key == id2.key) {
                  mp2.m_normalImpulse = mp1.m_normalImpulse;
                  mp2.m_tangentImpulse = mp1.m_tangentImpulse;
                  break;
                }
              }
            }
          } else {
            this.m_manifold.m_pointCount = 0;
          }
          if (touching != wasTouching) {
            bodyA.SetAwake(true);
            bodyB.SetAwake(true);
          }
        }
        if (touching) {
          this.m_flags |= b2Contact.e_touchingFlag;
        } else {
          this.m_flags &= ~b2Contact.e_touchingFlag;
        }
        if (wasTouching == false && touching == true) {
          listener.BeginContact(this);
        }
        if (wasTouching == true && touching == false) {
          listener.EndContact(this);
        }
        if ((this.m_flags & b2Contact.e_sensorFlag) == 0) {
          listener.PreSolve(this, this.m_oldManifold);
        }
      };
      b2Contact.prototype.Evaluate = function() {
      };
      b2Contact.prototype.ComputeTOI = function(sweepA, sweepB) {
        b2Contact.s_input.proxyA.Set(this.m_fixtureA.GetShape());
        b2Contact.s_input.proxyB.Set(this.m_fixtureB.GetShape());
        b2Contact.s_input.sweepA = sweepA;
        b2Contact.s_input.sweepB = sweepB;
        b2Contact.s_input.tolerance = b2Settings.b2_linearSlop;
        return b2TimeOfImpact.TimeOfImpact(b2Contact.s_input);
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.Contacts.b2Contact.e_sensorFlag = 1;
        Box2D.Dynamics.Contacts.b2Contact.e_continuousFlag = 2;
        Box2D.Dynamics.Contacts.b2Contact.e_islandFlag = 4;
        Box2D.Dynamics.Contacts.b2Contact.e_toiFlag = 8;
        Box2D.Dynamics.Contacts.b2Contact.e_touchingFlag = 16;
        Box2D.Dynamics.Contacts.b2Contact.e_enabledFlag = 32;
        Box2D.Dynamics.Contacts.b2Contact.e_filterFlag = 64;
        Box2D.Dynamics.Contacts.b2Contact.s_input = new b2TOIInput();
      });
      b2ContactConstraint.b2ContactConstraint = function() {
        this.localPlaneNormal = new b2Vec2();
        this.localPoint = new b2Vec2();
        this.normal = new b2Vec2();
        this.normalMass = new b2Mat22();
        this.K = new b2Mat22();
      };
      b2ContactConstraint.prototype.b2ContactConstraint = function() {
        this.points = new Vector(b2Settings.b2_maxManifoldPoints);
        for (var i2 = 0; i2 < b2Settings.b2_maxManifoldPoints; i2++) {
          this.points[i2] = new b2ContactConstraintPoint();
        }
      };
      b2ContactConstraintPoint.b2ContactConstraintPoint = function() {
        this.localPoint = new b2Vec2();
        this.rA = new b2Vec2();
        this.rB = new b2Vec2();
      };
      b2ContactEdge.b2ContactEdge = function() {
      };
      b2ContactFactory.b2ContactFactory = function() {
      };
      b2ContactFactory.prototype.b2ContactFactory = function(allocator) {
        this.m_allocator = allocator;
        this.InitializeRegisters();
      };
      b2ContactFactory.prototype.AddType = function(createFcn, destroyFcn, type1, type2) {
        if (type1 === void 0) type1 = 0;
        if (type2 === void 0) type2 = 0;
        this.m_registers[type1][type2].createFcn = createFcn;
        this.m_registers[type1][type2].destroyFcn = destroyFcn;
        this.m_registers[type1][type2].primary = true;
        if (type1 != type2) {
          this.m_registers[type2][type1].createFcn = createFcn;
          this.m_registers[type2][type1].destroyFcn = destroyFcn;
          this.m_registers[type2][type1].primary = false;
        }
      };
      b2ContactFactory.prototype.InitializeRegisters = function() {
        this.m_registers = new Vector(b2Shape.e_shapeTypeCount);
        for (var i2 = 0; i2 < b2Shape.e_shapeTypeCount; i2++) {
          this.m_registers[i2] = new Vector(b2Shape.e_shapeTypeCount);
          for (var j = 0; j < b2Shape.e_shapeTypeCount; j++) {
            this.m_registers[i2][j] = new b2ContactRegister();
          }
        }
        this.AddType(b2CircleContact.Create, b2CircleContact.Destroy, b2Shape.e_circleShape, b2Shape.e_circleShape);
        this.AddType(b2PolyAndCircleContact.Create, b2PolyAndCircleContact.Destroy, b2Shape.e_polygonShape, b2Shape.e_circleShape);
        this.AddType(b2PolygonContact.Create, b2PolygonContact.Destroy, b2Shape.e_polygonShape, b2Shape.e_polygonShape);
        this.AddType(b2EdgeAndCircleContact.Create, b2EdgeAndCircleContact.Destroy, b2Shape.e_edgeShape, b2Shape.e_circleShape);
        this.AddType(b2PolyAndEdgeContact.Create, b2PolyAndEdgeContact.Destroy, b2Shape.e_polygonShape, b2Shape.e_edgeShape);
      };
      b2ContactFactory.prototype.Create = function(fixtureA, fixtureB) {
        var type1 = parseInt(fixtureA.GetType());
        var type2 = parseInt(fixtureB.GetType());
        var reg = this.m_registers[type1][type2];
        var c;
        if (reg.pool) {
          c = reg.pool;
          reg.pool = c.m_next;
          reg.poolCount--;
          c.Reset(fixtureA, fixtureB);
          return c;
        }
        var createFcn = reg.createFcn;
        if (createFcn != null) {
          if (reg.primary) {
            c = createFcn(this.m_allocator);
            c.Reset(fixtureA, fixtureB);
            return c;
          } else {
            c = createFcn(this.m_allocator);
            c.Reset(fixtureB, fixtureA);
            return c;
          }
        } else {
          return null;
        }
      };
      b2ContactFactory.prototype.Destroy = function(contact) {
        if (contact.m_manifold.m_pointCount > 0) {
          contact.m_fixtureA.m_body.SetAwake(true);
          contact.m_fixtureB.m_body.SetAwake(true);
        }
        var type1 = parseInt(contact.m_fixtureA.GetType());
        var type2 = parseInt(contact.m_fixtureB.GetType());
        var reg = this.m_registers[type1][type2];
        if (true) {
          reg.poolCount++;
          contact.m_next = reg.pool;
          reg.pool = contact;
        }
        var destroyFcn = reg.destroyFcn;
        destroyFcn(contact, this.m_allocator);
      };
      b2ContactRegister.b2ContactRegister = function() {
      };
      b2ContactResult.b2ContactResult = function() {
        this.position = new b2Vec2();
        this.normal = new b2Vec2();
        this.id = new b2ContactID();
      };
      b2ContactSolver.b2ContactSolver = function() {
        this.m_step = new b2TimeStep();
        this.m_constraints = new Vector();
      };
      b2ContactSolver.prototype.b2ContactSolver = function() {
      };
      b2ContactSolver.prototype.Initialize = function(step, contacts, contactCount, allocator) {
        if (contactCount === void 0) contactCount = 0;
        var contact;
        this.m_step.Set(step);
        this.m_allocator = allocator;
        var i2 = 0;
        var tVec;
        var tMat;
        this.m_constraintCount = contactCount;
        while (this.m_constraints.length < this.m_constraintCount) {
          this.m_constraints[this.m_constraints.length] = new b2ContactConstraint();
        }
        for (i2 = 0; i2 < contactCount; ++i2) {
          contact = contacts[i2];
          var fixtureA = contact.m_fixtureA;
          var fixtureB = contact.m_fixtureB;
          var shapeA = fixtureA.m_shape;
          var shapeB = fixtureB.m_shape;
          var radiusA = shapeA.m_radius;
          var radiusB = shapeB.m_radius;
          var bodyA = fixtureA.m_body;
          var bodyB = fixtureB.m_body;
          var manifold = contact.GetManifold();
          var friction = b2Settings.b2MixFriction(fixtureA.GetFriction(), fixtureB.GetFriction());
          var restitution = b2Settings.b2MixRestitution(fixtureA.GetRestitution(), fixtureB.GetRestitution());
          var vAX = bodyA.m_linearVelocity.x;
          var vAY = bodyA.m_linearVelocity.y;
          var vBX = bodyB.m_linearVelocity.x;
          var vBY = bodyB.m_linearVelocity.y;
          var wA = bodyA.m_angularVelocity;
          var wB = bodyB.m_angularVelocity;
          b2Settings.b2Assert(manifold.m_pointCount > 0);
          b2ContactSolver.s_worldManifold.Initialize(manifold, bodyA.m_xf, radiusA, bodyB.m_xf, radiusB);
          var normalX = b2ContactSolver.s_worldManifold.m_normal.x;
          var normalY = b2ContactSolver.s_worldManifold.m_normal.y;
          var cc = this.m_constraints[i2];
          cc.bodyA = bodyA;
          cc.bodyB = bodyB;
          cc.manifold = manifold;
          cc.normal.x = normalX;
          cc.normal.y = normalY;
          cc.pointCount = manifold.m_pointCount;
          cc.friction = friction;
          cc.restitution = restitution;
          cc.localPlaneNormal.x = manifold.m_localPlaneNormal.x;
          cc.localPlaneNormal.y = manifold.m_localPlaneNormal.y;
          cc.localPoint.x = manifold.m_localPoint.x;
          cc.localPoint.y = manifold.m_localPoint.y;
          cc.radius = radiusA + radiusB;
          cc.type = manifold.m_type;
          for (var k = 0; k < cc.pointCount; ++k) {
            var cp = manifold.m_points[k];
            var ccp = cc.points[k];
            ccp.normalImpulse = cp.m_normalImpulse;
            ccp.tangentImpulse = cp.m_tangentImpulse;
            ccp.localPoint.SetV(cp.m_localPoint);
            var rAX = ccp.rA.x = b2ContactSolver.s_worldManifold.m_points[k].x - bodyA.m_sweep.c.x;
            var rAY = ccp.rA.y = b2ContactSolver.s_worldManifold.m_points[k].y - bodyA.m_sweep.c.y;
            var rBX = ccp.rB.x = b2ContactSolver.s_worldManifold.m_points[k].x - bodyB.m_sweep.c.x;
            var rBY = ccp.rB.y = b2ContactSolver.s_worldManifold.m_points[k].y - bodyB.m_sweep.c.y;
            var rnA = rAX * normalY - rAY * normalX;
            var rnB = rBX * normalY - rBY * normalX;
            rnA *= rnA;
            rnB *= rnB;
            var kNormal = bodyA.m_invMass + bodyB.m_invMass + bodyA.m_invI * rnA + bodyB.m_invI * rnB;
            ccp.normalMass = 1 / kNormal;
            var kEqualized = bodyA.m_mass * bodyA.m_invMass + bodyB.m_mass * bodyB.m_invMass;
            kEqualized += bodyA.m_mass * bodyA.m_invI * rnA + bodyB.m_mass * bodyB.m_invI * rnB;
            ccp.equalizedMass = 1 / kEqualized;
            var tangentX = normalY;
            var tangentY = -normalX;
            var rtA = rAX * tangentY - rAY * tangentX;
            var rtB = rBX * tangentY - rBY * tangentX;
            rtA *= rtA;
            rtB *= rtB;
            var kTangent = bodyA.m_invMass + bodyB.m_invMass + bodyA.m_invI * rtA + bodyB.m_invI * rtB;
            ccp.tangentMass = 1 / kTangent;
            ccp.velocityBias = 0;
            var tX = vBX + -wB * rBY - vAX - -wA * rAY;
            var tY = vBY + wB * rBX - vAY - wA * rAX;
            var vRel = cc.normal.x * tX + cc.normal.y * tY;
            if (vRel < -b2Settings.b2_velocityThreshold) {
              ccp.velocityBias += -cc.restitution * vRel;
            }
          }
          if (cc.pointCount == 2) {
            var ccp1 = cc.points[0];
            var ccp2 = cc.points[1];
            var invMassA = bodyA.m_invMass;
            var invIA = bodyA.m_invI;
            var invMassB = bodyB.m_invMass;
            var invIB = bodyB.m_invI;
            var rn1A = ccp1.rA.x * normalY - ccp1.rA.y * normalX;
            var rn1B = ccp1.rB.x * normalY - ccp1.rB.y * normalX;
            var rn2A = ccp2.rA.x * normalY - ccp2.rA.y * normalX;
            var rn2B = ccp2.rB.x * normalY - ccp2.rB.y * normalX;
            var k11 = invMassA + invMassB + invIA * rn1A * rn1A + invIB * rn1B * rn1B;
            var k22 = invMassA + invMassB + invIA * rn2A * rn2A + invIB * rn2B * rn2B;
            var k12 = invMassA + invMassB + invIA * rn1A * rn2A + invIB * rn1B * rn2B;
            var k_maxConditionNumber = 100;
            if (k11 * k11 < k_maxConditionNumber * (k11 * k22 - k12 * k12)) {
              cc.K.col1.Set(k11, k12);
              cc.K.col2.Set(k12, k22);
              cc.K.GetInverse(cc.normalMass);
            } else {
              cc.pointCount = 1;
            }
          }
        }
      };
      b2ContactSolver.prototype.InitVelocityConstraints = function(step) {
        var tVec;
        var tVec2;
        var tMat;
        for (var i2 = 0; i2 < this.m_constraintCount; ++i2) {
          var c = this.m_constraints[i2];
          var bodyA = c.bodyA;
          var bodyB = c.bodyB;
          var invMassA = bodyA.m_invMass;
          var invIA = bodyA.m_invI;
          var invMassB = bodyB.m_invMass;
          var invIB = bodyB.m_invI;
          var normalX = c.normal.x;
          var normalY = c.normal.y;
          var tangentX = normalY;
          var tangentY = -normalX;
          var tX = 0;
          var j = 0;
          var tCount = 0;
          if (step.warmStarting) {
            tCount = c.pointCount;
            for (j = 0; j < tCount; ++j) {
              var ccp = c.points[j];
              ccp.normalImpulse *= step.dtRatio;
              ccp.tangentImpulse *= step.dtRatio;
              var PX = ccp.normalImpulse * normalX + ccp.tangentImpulse * tangentX;
              var PY = ccp.normalImpulse * normalY + ccp.tangentImpulse * tangentY;
              bodyA.m_angularVelocity -= invIA * (ccp.rA.x * PY - ccp.rA.y * PX);
              bodyA.m_linearVelocity.x -= invMassA * PX;
              bodyA.m_linearVelocity.y -= invMassA * PY;
              bodyB.m_angularVelocity += invIB * (ccp.rB.x * PY - ccp.rB.y * PX);
              bodyB.m_linearVelocity.x += invMassB * PX;
              bodyB.m_linearVelocity.y += invMassB * PY;
            }
          } else {
            tCount = c.pointCount;
            for (j = 0; j < tCount; ++j) {
              var ccp2 = c.points[j];
              ccp2.normalImpulse = 0;
              ccp2.tangentImpulse = 0;
            }
          }
        }
      };
      b2ContactSolver.prototype.SolveVelocityConstraints = function() {
        var j = 0;
        var ccp;
        var rAX = 0;
        var rAY = 0;
        var rBX = 0;
        var rBY = 0;
        var dvX = 0;
        var dvY = 0;
        var vn = 0;
        var vt = 0;
        var lambda = 0;
        var maxFriction = 0;
        var newImpulse = 0;
        var PX = 0;
        var PY = 0;
        var dX = 0;
        var dY = 0;
        var P1X = 0;
        var P1Y = 0;
        var P2X = 0;
        var P2Y = 0;
        var tMat;
        var tVec;
        for (var i2 = 0; i2 < this.m_constraintCount; ++i2) {
          var c = this.m_constraints[i2];
          var bodyA = c.bodyA;
          var bodyB = c.bodyB;
          var wA = bodyA.m_angularVelocity;
          var wB = bodyB.m_angularVelocity;
          var vA = bodyA.m_linearVelocity;
          var vB = bodyB.m_linearVelocity;
          var invMassA = bodyA.m_invMass;
          var invIA = bodyA.m_invI;
          var invMassB = bodyB.m_invMass;
          var invIB = bodyB.m_invI;
          var normalX = c.normal.x;
          var normalY = c.normal.y;
          var tangentX = normalY;
          var tangentY = -normalX;
          var friction = c.friction;
          var tX = 0;
          for (j = 0; j < c.pointCount; j++) {
            ccp = c.points[j];
            dvX = vB.x - wB * ccp.rB.y - vA.x + wA * ccp.rA.y;
            dvY = vB.y + wB * ccp.rB.x - vA.y - wA * ccp.rA.x;
            vt = dvX * tangentX + dvY * tangentY;
            lambda = ccp.tangentMass * -vt;
            maxFriction = friction * ccp.normalImpulse;
            newImpulse = b2Math.Clamp(ccp.tangentImpulse + lambda, -maxFriction, maxFriction);
            lambda = newImpulse - ccp.tangentImpulse;
            PX = lambda * tangentX;
            PY = lambda * tangentY;
            vA.x -= invMassA * PX;
            vA.y -= invMassA * PY;
            wA -= invIA * (ccp.rA.x * PY - ccp.rA.y * PX);
            vB.x += invMassB * PX;
            vB.y += invMassB * PY;
            wB += invIB * (ccp.rB.x * PY - ccp.rB.y * PX);
            ccp.tangentImpulse = newImpulse;
          }
          var tCount = parseInt(c.pointCount);
          if (c.pointCount == 1) {
            ccp = c.points[0];
            dvX = vB.x + -wB * ccp.rB.y - vA.x - -wA * ccp.rA.y;
            dvY = vB.y + wB * ccp.rB.x - vA.y - wA * ccp.rA.x;
            vn = dvX * normalX + dvY * normalY;
            lambda = -ccp.normalMass * (vn - ccp.velocityBias);
            newImpulse = ccp.normalImpulse + lambda;
            newImpulse = newImpulse > 0 ? newImpulse : 0;
            lambda = newImpulse - ccp.normalImpulse;
            PX = lambda * normalX;
            PY = lambda * normalY;
            vA.x -= invMassA * PX;
            vA.y -= invMassA * PY;
            wA -= invIA * (ccp.rA.x * PY - ccp.rA.y * PX);
            vB.x += invMassB * PX;
            vB.y += invMassB * PY;
            wB += invIB * (ccp.rB.x * PY - ccp.rB.y * PX);
            ccp.normalImpulse = newImpulse;
          } else {
            var cp1 = c.points[0];
            var cp2 = c.points[1];
            var aX = cp1.normalImpulse;
            var aY = cp2.normalImpulse;
            var dv1X = vB.x - wB * cp1.rB.y - vA.x + wA * cp1.rA.y;
            var dv1Y = vB.y + wB * cp1.rB.x - vA.y - wA * cp1.rA.x;
            var dv2X = vB.x - wB * cp2.rB.y - vA.x + wA * cp2.rA.y;
            var dv2Y = vB.y + wB * cp2.rB.x - vA.y - wA * cp2.rA.x;
            var vn1 = dv1X * normalX + dv1Y * normalY;
            var vn2 = dv2X * normalX + dv2Y * normalY;
            var bX = vn1 - cp1.velocityBias;
            var bY = vn2 - cp2.velocityBias;
            tMat = c.K;
            bX -= tMat.col1.x * aX + tMat.col2.x * aY;
            bY -= tMat.col1.y * aX + tMat.col2.y * aY;
            var k_errorTol = 1e-3;
            for (; ; ) {
              tMat = c.normalMass;
              var xX = -(tMat.col1.x * bX + tMat.col2.x * bY);
              var xY = -(tMat.col1.y * bX + tMat.col2.y * bY);
              if (xX >= 0 && xY >= 0) {
                dX = xX - aX;
                dY = xY - aY;
                P1X = dX * normalX;
                P1Y = dX * normalY;
                P2X = dY * normalX;
                P2Y = dY * normalY;
                vA.x -= invMassA * (P1X + P2X);
                vA.y -= invMassA * (P1Y + P2Y);
                wA -= invIA * (cp1.rA.x * P1Y - cp1.rA.y * P1X + cp2.rA.x * P2Y - cp2.rA.y * P2X);
                vB.x += invMassB * (P1X + P2X);
                vB.y += invMassB * (P1Y + P2Y);
                wB += invIB * (cp1.rB.x * P1Y - cp1.rB.y * P1X + cp2.rB.x * P2Y - cp2.rB.y * P2X);
                cp1.normalImpulse = xX;
                cp2.normalImpulse = xY;
                break;
              }
              xX = -cp1.normalMass * bX;
              xY = 0;
              vn1 = 0;
              vn2 = c.K.col1.y * xX + bY;
              if (xX >= 0 && vn2 >= 0) {
                dX = xX - aX;
                dY = xY - aY;
                P1X = dX * normalX;
                P1Y = dX * normalY;
                P2X = dY * normalX;
                P2Y = dY * normalY;
                vA.x -= invMassA * (P1X + P2X);
                vA.y -= invMassA * (P1Y + P2Y);
                wA -= invIA * (cp1.rA.x * P1Y - cp1.rA.y * P1X + cp2.rA.x * P2Y - cp2.rA.y * P2X);
                vB.x += invMassB * (P1X + P2X);
                vB.y += invMassB * (P1Y + P2Y);
                wB += invIB * (cp1.rB.x * P1Y - cp1.rB.y * P1X + cp2.rB.x * P2Y - cp2.rB.y * P2X);
                cp1.normalImpulse = xX;
                cp2.normalImpulse = xY;
                break;
              }
              xX = 0;
              xY = -cp2.normalMass * bY;
              vn1 = c.K.col2.x * xY + bX;
              vn2 = 0;
              if (xY >= 0 && vn1 >= 0) {
                dX = xX - aX;
                dY = xY - aY;
                P1X = dX * normalX;
                P1Y = dX * normalY;
                P2X = dY * normalX;
                P2Y = dY * normalY;
                vA.x -= invMassA * (P1X + P2X);
                vA.y -= invMassA * (P1Y + P2Y);
                wA -= invIA * (cp1.rA.x * P1Y - cp1.rA.y * P1X + cp2.rA.x * P2Y - cp2.rA.y * P2X);
                vB.x += invMassB * (P1X + P2X);
                vB.y += invMassB * (P1Y + P2Y);
                wB += invIB * (cp1.rB.x * P1Y - cp1.rB.y * P1X + cp2.rB.x * P2Y - cp2.rB.y * P2X);
                cp1.normalImpulse = xX;
                cp2.normalImpulse = xY;
                break;
              }
              xX = 0;
              xY = 0;
              vn1 = bX;
              vn2 = bY;
              if (vn1 >= 0 && vn2 >= 0) {
                dX = xX - aX;
                dY = xY - aY;
                P1X = dX * normalX;
                P1Y = dX * normalY;
                P2X = dY * normalX;
                P2Y = dY * normalY;
                vA.x -= invMassA * (P1X + P2X);
                vA.y -= invMassA * (P1Y + P2Y);
                wA -= invIA * (cp1.rA.x * P1Y - cp1.rA.y * P1X + cp2.rA.x * P2Y - cp2.rA.y * P2X);
                vB.x += invMassB * (P1X + P2X);
                vB.y += invMassB * (P1Y + P2Y);
                wB += invIB * (cp1.rB.x * P1Y - cp1.rB.y * P1X + cp2.rB.x * P2Y - cp2.rB.y * P2X);
                cp1.normalImpulse = xX;
                cp2.normalImpulse = xY;
                break;
              }
              break;
            }
          }
          bodyA.m_angularVelocity = wA;
          bodyB.m_angularVelocity = wB;
        }
      };
      b2ContactSolver.prototype.FinalizeVelocityConstraints = function() {
        for (var i2 = 0; i2 < this.m_constraintCount; ++i2) {
          var c = this.m_constraints[i2];
          var m = c.manifold;
          for (var j = 0; j < c.pointCount; ++j) {
            var point1 = m.m_points[j];
            var point2 = c.points[j];
            point1.m_normalImpulse = point2.normalImpulse;
            point1.m_tangentImpulse = point2.tangentImpulse;
          }
        }
      };
      b2ContactSolver.prototype.SolvePositionConstraints = function(baumgarte) {
        if (baumgarte === void 0) baumgarte = 0;
        var minSeparation = 0;
        for (var i2 = 0; i2 < this.m_constraintCount; i2++) {
          var c = this.m_constraints[i2];
          var bodyA = c.bodyA;
          var bodyB = c.bodyB;
          var invMassA = bodyA.m_mass * bodyA.m_invMass;
          var invIA = bodyA.m_mass * bodyA.m_invI;
          var invMassB = bodyB.m_mass * bodyB.m_invMass;
          var invIB = bodyB.m_mass * bodyB.m_invI;
          b2ContactSolver.s_psm.Initialize(c);
          var normal = b2ContactSolver.s_psm.m_normal;
          for (var j = 0; j < c.pointCount; j++) {
            var ccp = c.points[j];
            var point2 = b2ContactSolver.s_psm.m_points[j];
            var separation = b2ContactSolver.s_psm.m_separations[j];
            var rAX = point2.x - bodyA.m_sweep.c.x;
            var rAY = point2.y - bodyA.m_sweep.c.y;
            var rBX = point2.x - bodyB.m_sweep.c.x;
            var rBY = point2.y - bodyB.m_sweep.c.y;
            minSeparation = minSeparation < separation ? minSeparation : separation;
            var C = b2Math.Clamp(baumgarte * (separation + b2Settings.b2_linearSlop), -b2Settings.b2_maxLinearCorrection, 0);
            var impulse = -ccp.equalizedMass * C;
            var PX = impulse * normal.x;
            var PY = impulse * normal.y;
            bodyA.m_sweep.c.x -= invMassA * PX;
            bodyA.m_sweep.c.y -= invMassA * PY;
            bodyA.m_sweep.a -= invIA * (rAX * PY - rAY * PX);
            bodyA.SynchronizeTransform();
            bodyB.m_sweep.c.x += invMassB * PX;
            bodyB.m_sweep.c.y += invMassB * PY;
            bodyB.m_sweep.a += invIB * (rBX * PY - rBY * PX);
            bodyB.SynchronizeTransform();
          }
        }
        return minSeparation > -1.5 * b2Settings.b2_linearSlop;
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.Contacts.b2ContactSolver.s_worldManifold = new b2WorldManifold();
        Box2D.Dynamics.Contacts.b2ContactSolver.s_psm = new b2PositionSolverManifold();
      });
      Box2D.inherit(b2EdgeAndCircleContact, Box2D.Dynamics.Contacts.b2Contact);
      b2EdgeAndCircleContact.prototype.__super = Box2D.Dynamics.Contacts.b2Contact.prototype;
      b2EdgeAndCircleContact.b2EdgeAndCircleContact = function() {
        Box2D.Dynamics.Contacts.b2Contact.b2Contact.apply(this, arguments);
      };
      b2EdgeAndCircleContact.Create = function(allocator) {
        return new b2EdgeAndCircleContact();
      };
      b2EdgeAndCircleContact.Destroy = function(contact, allocator) {
      };
      b2EdgeAndCircleContact.prototype.Reset = function(fixtureA, fixtureB) {
        this.__super.Reset.call(this, fixtureA, fixtureB);
      };
      b2EdgeAndCircleContact.prototype.Evaluate = function() {
        var bA = this.m_fixtureA.GetBody();
        var bB = this.m_fixtureB.GetBody();
        this.b2CollideEdgeAndCircle(this.m_manifold, this.m_fixtureA.GetShape() instanceof b2EdgeShape ? this.m_fixtureA.GetShape() : null, bA.m_xf, this.m_fixtureB.GetShape() instanceof b2CircleShape ? this.m_fixtureB.GetShape() : null, bB.m_xf);
      };
      b2EdgeAndCircleContact.prototype.b2CollideEdgeAndCircle = function(manifold, edge, xf1, circle, xf2) {
      };
      Box2D.inherit(b2NullContact, Box2D.Dynamics.Contacts.b2Contact);
      b2NullContact.prototype.__super = Box2D.Dynamics.Contacts.b2Contact.prototype;
      b2NullContact.b2NullContact = function() {
        Box2D.Dynamics.Contacts.b2Contact.b2Contact.apply(this, arguments);
      };
      b2NullContact.prototype.b2NullContact = function() {
        this.__super.b2Contact.call(this);
      };
      b2NullContact.prototype.Evaluate = function() {
      };
      Box2D.inherit(b2PolyAndCircleContact, Box2D.Dynamics.Contacts.b2Contact);
      b2PolyAndCircleContact.prototype.__super = Box2D.Dynamics.Contacts.b2Contact.prototype;
      b2PolyAndCircleContact.b2PolyAndCircleContact = function() {
        Box2D.Dynamics.Contacts.b2Contact.b2Contact.apply(this, arguments);
      };
      b2PolyAndCircleContact.Create = function(allocator) {
        return new b2PolyAndCircleContact();
      };
      b2PolyAndCircleContact.Destroy = function(contact, allocator) {
      };
      b2PolyAndCircleContact.prototype.Reset = function(fixtureA, fixtureB) {
        this.__super.Reset.call(this, fixtureA, fixtureB);
        b2Settings.b2Assert(fixtureA.GetType() == b2Shape.e_polygonShape);
        b2Settings.b2Assert(fixtureB.GetType() == b2Shape.e_circleShape);
      };
      b2PolyAndCircleContact.prototype.Evaluate = function() {
        var bA = this.m_fixtureA.m_body;
        var bB = this.m_fixtureB.m_body;
        b2Collision.CollidePolygonAndCircle(this.m_manifold, this.m_fixtureA.GetShape() instanceof b2PolygonShape ? this.m_fixtureA.GetShape() : null, bA.m_xf, this.m_fixtureB.GetShape() instanceof b2CircleShape ? this.m_fixtureB.GetShape() : null, bB.m_xf);
      };
      Box2D.inherit(b2PolyAndEdgeContact, Box2D.Dynamics.Contacts.b2Contact);
      b2PolyAndEdgeContact.prototype.__super = Box2D.Dynamics.Contacts.b2Contact.prototype;
      b2PolyAndEdgeContact.b2PolyAndEdgeContact = function() {
        Box2D.Dynamics.Contacts.b2Contact.b2Contact.apply(this, arguments);
      };
      b2PolyAndEdgeContact.Create = function(allocator) {
        return new b2PolyAndEdgeContact();
      };
      b2PolyAndEdgeContact.Destroy = function(contact, allocator) {
      };
      b2PolyAndEdgeContact.prototype.Reset = function(fixtureA, fixtureB) {
        this.__super.Reset.call(this, fixtureA, fixtureB);
        b2Settings.b2Assert(fixtureA.GetType() == b2Shape.e_polygonShape);
        b2Settings.b2Assert(fixtureB.GetType() == b2Shape.e_edgeShape);
      };
      b2PolyAndEdgeContact.prototype.Evaluate = function() {
        var bA = this.m_fixtureA.GetBody();
        var bB = this.m_fixtureB.GetBody();
        this.b2CollidePolyAndEdge(this.m_manifold, this.m_fixtureA.GetShape() instanceof b2PolygonShape ? this.m_fixtureA.GetShape() : null, bA.m_xf, this.m_fixtureB.GetShape() instanceof b2EdgeShape ? this.m_fixtureB.GetShape() : null, bB.m_xf);
      };
      b2PolyAndEdgeContact.prototype.b2CollidePolyAndEdge = function(manifold, polygon, xf1, edge, xf2) {
      };
      Box2D.inherit(b2PolygonContact, Box2D.Dynamics.Contacts.b2Contact);
      b2PolygonContact.prototype.__super = Box2D.Dynamics.Contacts.b2Contact.prototype;
      b2PolygonContact.b2PolygonContact = function() {
        Box2D.Dynamics.Contacts.b2Contact.b2Contact.apply(this, arguments);
      };
      b2PolygonContact.Create = function(allocator) {
        return new b2PolygonContact();
      };
      b2PolygonContact.Destroy = function(contact, allocator) {
      };
      b2PolygonContact.prototype.Reset = function(fixtureA, fixtureB) {
        this.__super.Reset.call(this, fixtureA, fixtureB);
      };
      b2PolygonContact.prototype.Evaluate = function() {
        var bA = this.m_fixtureA.GetBody();
        var bB = this.m_fixtureB.GetBody();
        b2Collision.CollidePolygons(this.m_manifold, this.m_fixtureA.GetShape() instanceof b2PolygonShape ? this.m_fixtureA.GetShape() : null, bA.m_xf, this.m_fixtureB.GetShape() instanceof b2PolygonShape ? this.m_fixtureB.GetShape() : null, bB.m_xf);
      };
      b2PositionSolverManifold.b2PositionSolverManifold = function() {
      };
      b2PositionSolverManifold.prototype.b2PositionSolverManifold = function() {
        this.m_normal = new b2Vec2();
        this.m_separations = new Vector_a2j_Number(b2Settings.b2_maxManifoldPoints);
        this.m_points = new Vector(b2Settings.b2_maxManifoldPoints);
        for (var i2 = 0; i2 < b2Settings.b2_maxManifoldPoints; i2++) {
          this.m_points[i2] = new b2Vec2();
        }
      };
      b2PositionSolverManifold.prototype.Initialize = function(cc) {
        b2Settings.b2Assert(cc.pointCount > 0);
        var i2 = 0;
        var clipPointX = 0;
        var clipPointY = 0;
        var tMat;
        var tVec;
        var planePointX = 0;
        var planePointY = 0;
        switch (cc.type) {
          case b2Manifold.e_circles:
            {
              tMat = cc.bodyA.m_xf.R;
              tVec = cc.localPoint;
              var pointAX = cc.bodyA.m_xf.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
              var pointAY = cc.bodyA.m_xf.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
              tMat = cc.bodyB.m_xf.R;
              tVec = cc.points[0].localPoint;
              var pointBX = cc.bodyB.m_xf.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
              var pointBY = cc.bodyB.m_xf.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
              var dX = pointBX - pointAX;
              var dY = pointBY - pointAY;
              var d2 = dX * dX + dY * dY;
              if (d2 > Number.MIN_VALUE * Number.MIN_VALUE) {
                var d = Math.sqrt(d2);
                this.m_normal.x = dX / d;
                this.m_normal.y = dY / d;
              } else {
                this.m_normal.x = 1;
                this.m_normal.y = 0;
              }
              this.m_points[0].x = 0.5 * (pointAX + pointBX);
              this.m_points[0].y = 0.5 * (pointAY + pointBY);
              this.m_separations[0] = dX * this.m_normal.x + dY * this.m_normal.y - cc.radius;
            }
            break;
          case b2Manifold.e_faceA:
            {
              tMat = cc.bodyA.m_xf.R;
              tVec = cc.localPlaneNormal;
              this.m_normal.x = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
              this.m_normal.y = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
              tMat = cc.bodyA.m_xf.R;
              tVec = cc.localPoint;
              planePointX = cc.bodyA.m_xf.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
              planePointY = cc.bodyA.m_xf.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
              tMat = cc.bodyB.m_xf.R;
              for (i2 = 0; i2 < cc.pointCount; ++i2) {
                tVec = cc.points[i2].localPoint;
                clipPointX = cc.bodyB.m_xf.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
                clipPointY = cc.bodyB.m_xf.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
                this.m_separations[i2] = (clipPointX - planePointX) * this.m_normal.x + (clipPointY - planePointY) * this.m_normal.y - cc.radius;
                this.m_points[i2].x = clipPointX;
                this.m_points[i2].y = clipPointY;
              }
            }
            break;
          case b2Manifold.e_faceB:
            {
              tMat = cc.bodyB.m_xf.R;
              tVec = cc.localPlaneNormal;
              this.m_normal.x = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
              this.m_normal.y = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
              tMat = cc.bodyB.m_xf.R;
              tVec = cc.localPoint;
              planePointX = cc.bodyB.m_xf.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
              planePointY = cc.bodyB.m_xf.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
              tMat = cc.bodyA.m_xf.R;
              for (i2 = 0; i2 < cc.pointCount; ++i2) {
                tVec = cc.points[i2].localPoint;
                clipPointX = cc.bodyA.m_xf.position.x + (tMat.col1.x * tVec.x + tMat.col2.x * tVec.y);
                clipPointY = cc.bodyA.m_xf.position.y + (tMat.col1.y * tVec.x + tMat.col2.y * tVec.y);
                this.m_separations[i2] = (clipPointX - planePointX) * this.m_normal.x + (clipPointY - planePointY) * this.m_normal.y - cc.radius;
                this.m_points[i2].Set(clipPointX, clipPointY);
              }
              this.m_normal.x *= -1;
              this.m_normal.y *= -1;
            }
            break;
        }
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.Contacts.b2PositionSolverManifold.circlePointA = new b2Vec2();
        Box2D.Dynamics.Contacts.b2PositionSolverManifold.circlePointB = new b2Vec2();
      });
    })();
    (function() {
      var b2Body = Box2D.Dynamics.b2Body, b2BodyDef = Box2D.Dynamics.b2BodyDef, b2ContactFilter = Box2D.Dynamics.b2ContactFilter, b2ContactImpulse = Box2D.Dynamics.b2ContactImpulse, b2ContactListener = Box2D.Dynamics.b2ContactListener, b2ContactManager = Box2D.Dynamics.b2ContactManager, b2DebugDraw = Box2D.Dynamics.b2DebugDraw, b2DestructionListener = Box2D.Dynamics.b2DestructionListener, b2FilterData = Box2D.Dynamics.b2FilterData, b2Fixture = Box2D.Dynamics.b2Fixture, b2FixtureDef = Box2D.Dynamics.b2FixtureDef, b2Island = Box2D.Dynamics.b2Island, b2TimeStep = Box2D.Dynamics.b2TimeStep, b2World = Box2D.Dynamics.b2World, b2Mat22 = Box2D.Common.Math.b2Mat22, b2Mat33 = Box2D.Common.Math.b2Mat33, b2Math = Box2D.Common.Math.b2Math, b2Sweep = Box2D.Common.Math.b2Sweep, b2Transform = Box2D.Common.Math.b2Transform, b2Vec2 = Box2D.Common.Math.b2Vec2, b2Vec3 = Box2D.Common.Math.b2Vec3, b2Color = Box2D.Common.b2Color, b2internal = Box2D.Common.b2internal, b2Settings = Box2D.Common.b2Settings, b2CircleShape = Box2D.Collision.Shapes.b2CircleShape, b2EdgeChainDef = Box2D.Collision.Shapes.b2EdgeChainDef, b2EdgeShape = Box2D.Collision.Shapes.b2EdgeShape, b2MassData = Box2D.Collision.Shapes.b2MassData, b2PolygonShape = Box2D.Collision.Shapes.b2PolygonShape, b2Shape = Box2D.Collision.Shapes.b2Shape, b2BuoyancyController = Box2D.Dynamics.Controllers.b2BuoyancyController, b2ConstantAccelController = Box2D.Dynamics.Controllers.b2ConstantAccelController, b2ConstantForceController = Box2D.Dynamics.Controllers.b2ConstantForceController, b2Controller = Box2D.Dynamics.Controllers.b2Controller, b2ControllerEdge = Box2D.Dynamics.Controllers.b2ControllerEdge, b2GravityController = Box2D.Dynamics.Controllers.b2GravityController, b2TensorDampingController = Box2D.Dynamics.Controllers.b2TensorDampingController;
      Box2D.inherit(b2BuoyancyController, Box2D.Dynamics.Controllers.b2Controller);
      b2BuoyancyController.prototype.__super = Box2D.Dynamics.Controllers.b2Controller.prototype;
      b2BuoyancyController.b2BuoyancyController = function() {
        Box2D.Dynamics.Controllers.b2Controller.b2Controller.apply(this, arguments);
        this.normal = new b2Vec2(0, -1);
        this.offset = 0;
        this.density = 0;
        this.velocity = new b2Vec2(0, 0);
        this.linearDrag = 2;
        this.angularDrag = 1;
        this.useDensity = false;
        this.useWorldGravity = true;
        this.gravity = null;
      };
      b2BuoyancyController.prototype.Step = function(step) {
        if (!this.m_bodyList) return;
        if (this.useWorldGravity) {
          this.gravity = this.GetWorld().GetGravity().Copy();
        }
        for (var i2 = this.m_bodyList; i2; i2 = i2.nextBody) {
          var body = i2.body;
          if (body.IsAwake() == false) {
            continue;
          }
          var areac = new b2Vec2();
          var massc = new b2Vec2();
          var area = 0;
          var mass = 0;
          for (var fixture = body.GetFixtureList(); fixture; fixture = fixture.GetNext()) {
            var sc = new b2Vec2();
            var sarea = fixture.GetShape().ComputeSubmergedArea(this.normal, this.offset, body.GetTransform(), sc);
            area += sarea;
            areac.x += sarea * sc.x;
            areac.y += sarea * sc.y;
            var shapeDensity = 0;
            if (this.useDensity) {
              shapeDensity = 1;
            } else {
              shapeDensity = 1;
            }
            mass += sarea * shapeDensity;
            massc.x += sarea * sc.x * shapeDensity;
            massc.y += sarea * sc.y * shapeDensity;
          }
          areac.x /= area;
          areac.y /= area;
          massc.x /= mass;
          massc.y /= mass;
          if (area < Number.MIN_VALUE) continue;
          var buoyancyForce = this.gravity.GetNegative();
          buoyancyForce.Multiply(this.density * area);
          body.ApplyForce(buoyancyForce, massc);
          var dragForce = body.GetLinearVelocityFromWorldPoint(areac);
          dragForce.Subtract(this.velocity);
          dragForce.Multiply(-this.linearDrag * area);
          body.ApplyForce(dragForce, areac);
          body.ApplyTorque(-body.GetInertia() / body.GetMass() * area * body.GetAngularVelocity() * this.angularDrag);
        }
      };
      b2BuoyancyController.prototype.Draw = function(debugDraw) {
        var r = 1e3;
        var p1 = new b2Vec2();
        var p2 = new b2Vec2();
        p1.x = this.normal.x * this.offset + this.normal.y * r;
        p1.y = this.normal.y * this.offset - this.normal.x * r;
        p2.x = this.normal.x * this.offset - this.normal.y * r;
        p2.y = this.normal.y * this.offset + this.normal.x * r;
        var color = new b2Color(0, 0, 1);
        debugDraw.DrawSegment(p1, p2, color);
      };
      Box2D.inherit(b2ConstantAccelController, Box2D.Dynamics.Controllers.b2Controller);
      b2ConstantAccelController.prototype.__super = Box2D.Dynamics.Controllers.b2Controller.prototype;
      b2ConstantAccelController.b2ConstantAccelController = function() {
        Box2D.Dynamics.Controllers.b2Controller.b2Controller.apply(this, arguments);
        this.A = new b2Vec2(0, 0);
      };
      b2ConstantAccelController.prototype.Step = function(step) {
        var smallA = new b2Vec2(this.A.x * step.dt, this.A.y * step.dt);
        for (var i2 = this.m_bodyList; i2; i2 = i2.nextBody) {
          var body = i2.body;
          if (!body.IsAwake()) continue;
          body.SetLinearVelocity(new b2Vec2(body.GetLinearVelocity().x + smallA.x, body.GetLinearVelocity().y + smallA.y));
        }
      };
      Box2D.inherit(b2ConstantForceController, Box2D.Dynamics.Controllers.b2Controller);
      b2ConstantForceController.prototype.__super = Box2D.Dynamics.Controllers.b2Controller.prototype;
      b2ConstantForceController.b2ConstantForceController = function() {
        Box2D.Dynamics.Controllers.b2Controller.b2Controller.apply(this, arguments);
        this.F = new b2Vec2(0, 0);
      };
      b2ConstantForceController.prototype.Step = function(step) {
        for (var i2 = this.m_bodyList; i2; i2 = i2.nextBody) {
          var body = i2.body;
          if (!body.IsAwake()) continue;
          body.ApplyForce(this.F, body.GetWorldCenter());
        }
      };
      b2Controller.b2Controller = function() {
      };
      b2Controller.prototype.Step = function(step) {
      };
      b2Controller.prototype.Draw = function(debugDraw) {
      };
      b2Controller.prototype.AddBody = function(body) {
        var edge = new b2ControllerEdge();
        edge.controller = this;
        edge.body = body;
        edge.nextBody = this.m_bodyList;
        edge.prevBody = null;
        this.m_bodyList = edge;
        if (edge.nextBody) edge.nextBody.prevBody = edge;
        this.m_bodyCount++;
        edge.nextController = body.m_controllerList;
        edge.prevController = null;
        body.m_controllerList = edge;
        if (edge.nextController) edge.nextController.prevController = edge;
        body.m_controllerCount++;
      };
      b2Controller.prototype.RemoveBody = function(body) {
        var edge = body.m_controllerList;
        while (edge && edge.controller != this)
          edge = edge.nextController;
        if (edge.prevBody) edge.prevBody.nextBody = edge.nextBody;
        if (edge.nextBody) edge.nextBody.prevBody = edge.prevBody;
        if (edge.nextController) edge.nextController.prevController = edge.prevController;
        if (edge.prevController) edge.prevController.nextController = edge.nextController;
        if (this.m_bodyList == edge) this.m_bodyList = edge.nextBody;
        if (body.m_controllerList == edge) body.m_controllerList = edge.nextController;
        body.m_controllerCount--;
        this.m_bodyCount--;
      };
      b2Controller.prototype.Clear = function() {
        while (this.m_bodyList)
          this.RemoveBody(this.m_bodyList.body);
      };
      b2Controller.prototype.GetNext = function() {
        return this.m_next;
      };
      b2Controller.prototype.GetWorld = function() {
        return this.m_world;
      };
      b2Controller.prototype.GetBodyList = function() {
        return this.m_bodyList;
      };
      b2ControllerEdge.b2ControllerEdge = function() {
      };
      Box2D.inherit(b2GravityController, Box2D.Dynamics.Controllers.b2Controller);
      b2GravityController.prototype.__super = Box2D.Dynamics.Controllers.b2Controller.prototype;
      b2GravityController.b2GravityController = function() {
        Box2D.Dynamics.Controllers.b2Controller.b2Controller.apply(this, arguments);
        this.G = 1;
        this.invSqr = true;
      };
      b2GravityController.prototype.Step = function(step) {
        var i2 = null;
        var body1 = null;
        var p1 = null;
        var mass1 = 0;
        var j = null;
        var body2 = null;
        var p2 = null;
        var dx = 0;
        var dy = 0;
        var r2 = 0;
        var f = null;
        if (this.invSqr) {
          for (i2 = this.m_bodyList; i2; i2 = i2.nextBody) {
            body1 = i2.body;
            p1 = body1.GetWorldCenter();
            mass1 = body1.GetMass();
            for (j = this.m_bodyList; j != i2; j = j.nextBody) {
              body2 = j.body;
              p2 = body2.GetWorldCenter();
              dx = p2.x - p1.x;
              dy = p2.y - p1.y;
              r2 = dx * dx + dy * dy;
              if (r2 < Number.MIN_VALUE) continue;
              f = new b2Vec2(dx, dy);
              f.Multiply(this.G / r2 / Math.sqrt(r2) * mass1 * body2.GetMass());
              if (body1.IsAwake()) body1.ApplyForce(f, p1);
              f.Multiply(-1);
              if (body2.IsAwake()) body2.ApplyForce(f, p2);
            }
          }
        } else {
          for (i2 = this.m_bodyList; i2; i2 = i2.nextBody) {
            body1 = i2.body;
            p1 = body1.GetWorldCenter();
            mass1 = body1.GetMass();
            for (j = this.m_bodyList; j != i2; j = j.nextBody) {
              body2 = j.body;
              p2 = body2.GetWorldCenter();
              dx = p2.x - p1.x;
              dy = p2.y - p1.y;
              r2 = dx * dx + dy * dy;
              if (r2 < Number.MIN_VALUE) continue;
              f = new b2Vec2(dx, dy);
              f.Multiply(this.G / r2 * mass1 * body2.GetMass());
              if (body1.IsAwake()) body1.ApplyForce(f, p1);
              f.Multiply(-1);
              if (body2.IsAwake()) body2.ApplyForce(f, p2);
            }
          }
        }
      };
      Box2D.inherit(b2TensorDampingController, Box2D.Dynamics.Controllers.b2Controller);
      b2TensorDampingController.prototype.__super = Box2D.Dynamics.Controllers.b2Controller.prototype;
      b2TensorDampingController.b2TensorDampingController = function() {
        Box2D.Dynamics.Controllers.b2Controller.b2Controller.apply(this, arguments);
        this.T = new b2Mat22();
        this.maxTimestep = 0;
      };
      b2TensorDampingController.prototype.SetAxisAligned = function(xDamping, yDamping) {
        if (xDamping === void 0) xDamping = 0;
        if (yDamping === void 0) yDamping = 0;
        this.T.col1.x = -xDamping;
        this.T.col1.y = 0;
        this.T.col2.x = 0;
        this.T.col2.y = -yDamping;
        if (xDamping > 0 || yDamping > 0) {
          this.maxTimestep = 1 / Math.max(xDamping, yDamping);
        } else {
          this.maxTimestep = 0;
        }
      };
      b2TensorDampingController.prototype.Step = function(step) {
        var timestep = step.dt;
        if (timestep <= Number.MIN_VALUE) return;
        if (timestep > this.maxTimestep && this.maxTimestep > 0) timestep = this.maxTimestep;
        for (var i2 = this.m_bodyList; i2; i2 = i2.nextBody) {
          var body = i2.body;
          if (!body.IsAwake()) {
            continue;
          }
          var damping = body.GetWorldVector(b2Math.MulMV(this.T, body.GetLocalVector(body.GetLinearVelocity())));
          body.SetLinearVelocity(new b2Vec2(body.GetLinearVelocity().x + damping.x * timestep, body.GetLinearVelocity().y + damping.y * timestep));
        }
      };
    })();
    (function() {
      var b2Color = Box2D.Common.b2Color, b2internal = Box2D.Common.b2internal, b2Settings = Box2D.Common.b2Settings, b2Mat22 = Box2D.Common.Math.b2Mat22, b2Mat33 = Box2D.Common.Math.b2Mat33, b2Math = Box2D.Common.Math.b2Math, b2Sweep = Box2D.Common.Math.b2Sweep, b2Transform = Box2D.Common.Math.b2Transform, b2Vec2 = Box2D.Common.Math.b2Vec2, b2Vec3 = Box2D.Common.Math.b2Vec3, b2DistanceJoint = Box2D.Dynamics.Joints.b2DistanceJoint, b2DistanceJointDef = Box2D.Dynamics.Joints.b2DistanceJointDef, b2FrictionJoint = Box2D.Dynamics.Joints.b2FrictionJoint, b2FrictionJointDef = Box2D.Dynamics.Joints.b2FrictionJointDef, b2GearJoint = Box2D.Dynamics.Joints.b2GearJoint, b2GearJointDef = Box2D.Dynamics.Joints.b2GearJointDef, b2Jacobian = Box2D.Dynamics.Joints.b2Jacobian, b2Joint = Box2D.Dynamics.Joints.b2Joint, b2JointDef = Box2D.Dynamics.Joints.b2JointDef, b2JointEdge = Box2D.Dynamics.Joints.b2JointEdge, b2LineJoint = Box2D.Dynamics.Joints.b2LineJoint, b2LineJointDef = Box2D.Dynamics.Joints.b2LineJointDef, b2MouseJoint = Box2D.Dynamics.Joints.b2MouseJoint, b2MouseJointDef = Box2D.Dynamics.Joints.b2MouseJointDef, b2PrismaticJoint = Box2D.Dynamics.Joints.b2PrismaticJoint, b2PrismaticJointDef = Box2D.Dynamics.Joints.b2PrismaticJointDef, b2PulleyJoint = Box2D.Dynamics.Joints.b2PulleyJoint, b2PulleyJointDef = Box2D.Dynamics.Joints.b2PulleyJointDef, b2RevoluteJoint = Box2D.Dynamics.Joints.b2RevoluteJoint, b2RevoluteJointDef = Box2D.Dynamics.Joints.b2RevoluteJointDef, b2WeldJoint = Box2D.Dynamics.Joints.b2WeldJoint, b2WeldJointDef = Box2D.Dynamics.Joints.b2WeldJointDef, b2Body = Box2D.Dynamics.b2Body, b2BodyDef = Box2D.Dynamics.b2BodyDef, b2ContactFilter = Box2D.Dynamics.b2ContactFilter, b2ContactImpulse = Box2D.Dynamics.b2ContactImpulse, b2ContactListener = Box2D.Dynamics.b2ContactListener, b2ContactManager = Box2D.Dynamics.b2ContactManager, b2DebugDraw = Box2D.Dynamics.b2DebugDraw, b2DestructionListener = Box2D.Dynamics.b2DestructionListener, b2FilterData = Box2D.Dynamics.b2FilterData, b2Fixture = Box2D.Dynamics.b2Fixture, b2FixtureDef = Box2D.Dynamics.b2FixtureDef, b2Island = Box2D.Dynamics.b2Island, b2TimeStep = Box2D.Dynamics.b2TimeStep, b2World = Box2D.Dynamics.b2World;
      Box2D.inherit(b2DistanceJoint, Box2D.Dynamics.Joints.b2Joint);
      b2DistanceJoint.prototype.__super = Box2D.Dynamics.Joints.b2Joint.prototype;
      b2DistanceJoint.b2DistanceJoint = function() {
        Box2D.Dynamics.Joints.b2Joint.b2Joint.apply(this, arguments);
        this.m_localAnchor1 = new b2Vec2();
        this.m_localAnchor2 = new b2Vec2();
        this.m_u = new b2Vec2();
      };
      b2DistanceJoint.prototype.GetAnchorA = function() {
        return this.m_bodyA.GetWorldPoint(this.m_localAnchor1);
      };
      b2DistanceJoint.prototype.GetAnchorB = function() {
        return this.m_bodyB.GetWorldPoint(this.m_localAnchor2);
      };
      b2DistanceJoint.prototype.GetReactionForce = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return new b2Vec2(inv_dt * this.m_impulse * this.m_u.x, inv_dt * this.m_impulse * this.m_u.y);
      };
      b2DistanceJoint.prototype.GetReactionTorque = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return 0;
      };
      b2DistanceJoint.prototype.GetLength = function() {
        return this.m_length;
      };
      b2DistanceJoint.prototype.SetLength = function(length) {
        if (length === void 0) length = 0;
        this.m_length = length;
      };
      b2DistanceJoint.prototype.GetFrequency = function() {
        return this.m_frequencyHz;
      };
      b2DistanceJoint.prototype.SetFrequency = function(hz) {
        if (hz === void 0) hz = 0;
        this.m_frequencyHz = hz;
      };
      b2DistanceJoint.prototype.GetDampingRatio = function() {
        return this.m_dampingRatio;
      };
      b2DistanceJoint.prototype.SetDampingRatio = function(ratio) {
        if (ratio === void 0) ratio = 0;
        this.m_dampingRatio = ratio;
      };
      b2DistanceJoint.prototype.b2DistanceJoint = function(def) {
        this.__super.b2Joint.call(this, def);
        var tMat;
        var tX = 0;
        var tY = 0;
        this.m_localAnchor1.SetV(def.localAnchorA);
        this.m_localAnchor2.SetV(def.localAnchorB);
        this.m_length = def.length;
        this.m_frequencyHz = def.frequencyHz;
        this.m_dampingRatio = def.dampingRatio;
        this.m_impulse = 0;
        this.m_gamma = 0;
        this.m_bias = 0;
      };
      b2DistanceJoint.prototype.InitVelocityConstraints = function(step) {
        var tMat;
        var tX = 0;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        tMat = bA.m_xf.R;
        var r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
        var r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
        tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
        r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
        r1X = tX;
        tMat = bB.m_xf.R;
        var r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
        var r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
        r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
        r2X = tX;
        this.m_u.x = bB.m_sweep.c.x + r2X - bA.m_sweep.c.x - r1X;
        this.m_u.y = bB.m_sweep.c.y + r2Y - bA.m_sweep.c.y - r1Y;
        var length = Math.sqrt(this.m_u.x * this.m_u.x + this.m_u.y * this.m_u.y);
        if (length > b2Settings.b2_linearSlop) {
          this.m_u.Multiply(1 / length);
        } else {
          this.m_u.SetZero();
        }
        var cr1u = r1X * this.m_u.y - r1Y * this.m_u.x;
        var cr2u = r2X * this.m_u.y - r2Y * this.m_u.x;
        var invMass = bA.m_invMass + bA.m_invI * cr1u * cr1u + bB.m_invMass + bB.m_invI * cr2u * cr2u;
        this.m_mass = invMass != 0 ? 1 / invMass : 0;
        if (this.m_frequencyHz > 0) {
          var C = length - this.m_length;
          var omega = 2 * Math.PI * this.m_frequencyHz;
          var d = 2 * this.m_mass * this.m_dampingRatio * omega;
          var k = this.m_mass * omega * omega;
          this.m_gamma = step.dt * (d + step.dt * k);
          this.m_gamma = this.m_gamma != 0 ? 1 / this.m_gamma : 0;
          this.m_bias = C * step.dt * k * this.m_gamma;
          this.m_mass = invMass + this.m_gamma;
          this.m_mass = this.m_mass != 0 ? 1 / this.m_mass : 0;
        }
        if (step.warmStarting) {
          this.m_impulse *= step.dtRatio;
          var PX = this.m_impulse * this.m_u.x;
          var PY = this.m_impulse * this.m_u.y;
          bA.m_linearVelocity.x -= bA.m_invMass * PX;
          bA.m_linearVelocity.y -= bA.m_invMass * PY;
          bA.m_angularVelocity -= bA.m_invI * (r1X * PY - r1Y * PX);
          bB.m_linearVelocity.x += bB.m_invMass * PX;
          bB.m_linearVelocity.y += bB.m_invMass * PY;
          bB.m_angularVelocity += bB.m_invI * (r2X * PY - r2Y * PX);
        } else {
          this.m_impulse = 0;
        }
      };
      b2DistanceJoint.prototype.SolveVelocityConstraints = function(step) {
        var tMat;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        tMat = bA.m_xf.R;
        var r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
        var r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
        var tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
        r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
        r1X = tX;
        tMat = bB.m_xf.R;
        var r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
        var r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
        r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
        r2X = tX;
        var v1X = bA.m_linearVelocity.x + -bA.m_angularVelocity * r1Y;
        var v1Y = bA.m_linearVelocity.y + bA.m_angularVelocity * r1X;
        var v2X = bB.m_linearVelocity.x + -bB.m_angularVelocity * r2Y;
        var v2Y = bB.m_linearVelocity.y + bB.m_angularVelocity * r2X;
        var Cdot = this.m_u.x * (v2X - v1X) + this.m_u.y * (v2Y - v1Y);
        var impulse = -this.m_mass * (Cdot + this.m_bias + this.m_gamma * this.m_impulse);
        this.m_impulse += impulse;
        var PX = impulse * this.m_u.x;
        var PY = impulse * this.m_u.y;
        bA.m_linearVelocity.x -= bA.m_invMass * PX;
        bA.m_linearVelocity.y -= bA.m_invMass * PY;
        bA.m_angularVelocity -= bA.m_invI * (r1X * PY - r1Y * PX);
        bB.m_linearVelocity.x += bB.m_invMass * PX;
        bB.m_linearVelocity.y += bB.m_invMass * PY;
        bB.m_angularVelocity += bB.m_invI * (r2X * PY - r2Y * PX);
      };
      b2DistanceJoint.prototype.SolvePositionConstraints = function(baumgarte) {
        if (baumgarte === void 0) baumgarte = 0;
        var tMat;
        if (this.m_frequencyHz > 0) {
          return true;
        }
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        tMat = bA.m_xf.R;
        var r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
        var r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
        var tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
        r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
        r1X = tX;
        tMat = bB.m_xf.R;
        var r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
        var r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
        r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
        r2X = tX;
        var dX = bB.m_sweep.c.x + r2X - bA.m_sweep.c.x - r1X;
        var dY = bB.m_sweep.c.y + r2Y - bA.m_sweep.c.y - r1Y;
        var length = Math.sqrt(dX * dX + dY * dY);
        dX /= length;
        dY /= length;
        var C = length - this.m_length;
        C = b2Math.Clamp(C, -b2Settings.b2_maxLinearCorrection, b2Settings.b2_maxLinearCorrection);
        var impulse = -this.m_mass * C;
        this.m_u.Set(dX, dY);
        var PX = impulse * this.m_u.x;
        var PY = impulse * this.m_u.y;
        bA.m_sweep.c.x -= bA.m_invMass * PX;
        bA.m_sweep.c.y -= bA.m_invMass * PY;
        bA.m_sweep.a -= bA.m_invI * (r1X * PY - r1Y * PX);
        bB.m_sweep.c.x += bB.m_invMass * PX;
        bB.m_sweep.c.y += bB.m_invMass * PY;
        bB.m_sweep.a += bB.m_invI * (r2X * PY - r2Y * PX);
        bA.SynchronizeTransform();
        bB.SynchronizeTransform();
        return b2Math.Abs(C) < b2Settings.b2_linearSlop;
      };
      Box2D.inherit(b2DistanceJointDef, Box2D.Dynamics.Joints.b2JointDef);
      b2DistanceJointDef.prototype.__super = Box2D.Dynamics.Joints.b2JointDef.prototype;
      b2DistanceJointDef.b2DistanceJointDef = function() {
        Box2D.Dynamics.Joints.b2JointDef.b2JointDef.apply(this, arguments);
        this.localAnchorA = new b2Vec2();
        this.localAnchorB = new b2Vec2();
      };
      b2DistanceJointDef.prototype.b2DistanceJointDef = function() {
        this.__super.b2JointDef.call(this);
        this.type = b2Joint.e_distanceJoint;
        this.length = 1;
        this.frequencyHz = 0;
        this.dampingRatio = 0;
      };
      b2DistanceJointDef.prototype.Initialize = function(bA, bB, anchorA, anchorB) {
        this.bodyA = bA;
        this.bodyB = bB;
        this.localAnchorA.SetV(this.bodyA.GetLocalPoint(anchorA));
        this.localAnchorB.SetV(this.bodyB.GetLocalPoint(anchorB));
        var dX = anchorB.x - anchorA.x;
        var dY = anchorB.y - anchorA.y;
        this.length = Math.sqrt(dX * dX + dY * dY);
        this.frequencyHz = 0;
        this.dampingRatio = 0;
      };
      Box2D.inherit(b2FrictionJoint, Box2D.Dynamics.Joints.b2Joint);
      b2FrictionJoint.prototype.__super = Box2D.Dynamics.Joints.b2Joint.prototype;
      b2FrictionJoint.b2FrictionJoint = function() {
        Box2D.Dynamics.Joints.b2Joint.b2Joint.apply(this, arguments);
        this.m_localAnchorA = new b2Vec2();
        this.m_localAnchorB = new b2Vec2();
        this.m_linearMass = new b2Mat22();
        this.m_linearImpulse = new b2Vec2();
      };
      b2FrictionJoint.prototype.GetAnchorA = function() {
        return this.m_bodyA.GetWorldPoint(this.m_localAnchorA);
      };
      b2FrictionJoint.prototype.GetAnchorB = function() {
        return this.m_bodyB.GetWorldPoint(this.m_localAnchorB);
      };
      b2FrictionJoint.prototype.GetReactionForce = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return new b2Vec2(inv_dt * this.m_linearImpulse.x, inv_dt * this.m_linearImpulse.y);
      };
      b2FrictionJoint.prototype.GetReactionTorque = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return inv_dt * this.m_angularImpulse;
      };
      b2FrictionJoint.prototype.SetMaxForce = function(force) {
        if (force === void 0) force = 0;
        this.m_maxForce = force;
      };
      b2FrictionJoint.prototype.GetMaxForce = function() {
        return this.m_maxForce;
      };
      b2FrictionJoint.prototype.SetMaxTorque = function(torque) {
        if (torque === void 0) torque = 0;
        this.m_maxTorque = torque;
      };
      b2FrictionJoint.prototype.GetMaxTorque = function() {
        return this.m_maxTorque;
      };
      b2FrictionJoint.prototype.b2FrictionJoint = function(def) {
        this.__super.b2Joint.call(this, def);
        this.m_localAnchorA.SetV(def.localAnchorA);
        this.m_localAnchorB.SetV(def.localAnchorB);
        this.m_linearMass.SetZero();
        this.m_angularMass = 0;
        this.m_linearImpulse.SetZero();
        this.m_angularImpulse = 0;
        this.m_maxForce = def.maxForce;
        this.m_maxTorque = def.maxTorque;
      };
      b2FrictionJoint.prototype.InitVelocityConstraints = function(step) {
        var tMat;
        var tX = 0;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        tMat = bA.m_xf.R;
        var rAX = this.m_localAnchorA.x - bA.m_sweep.localCenter.x;
        var rAY = this.m_localAnchorA.y - bA.m_sweep.localCenter.y;
        tX = tMat.col1.x * rAX + tMat.col2.x * rAY;
        rAY = tMat.col1.y * rAX + tMat.col2.y * rAY;
        rAX = tX;
        tMat = bB.m_xf.R;
        var rBX = this.m_localAnchorB.x - bB.m_sweep.localCenter.x;
        var rBY = this.m_localAnchorB.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * rBX + tMat.col2.x * rBY;
        rBY = tMat.col1.y * rBX + tMat.col2.y * rBY;
        rBX = tX;
        var mA = bA.m_invMass;
        var mB = bB.m_invMass;
        var iA = bA.m_invI;
        var iB = bB.m_invI;
        var K = new b2Mat22();
        K.col1.x = mA + mB;
        K.col2.x = 0;
        K.col1.y = 0;
        K.col2.y = mA + mB;
        K.col1.x += iA * rAY * rAY;
        K.col2.x += -iA * rAX * rAY;
        K.col1.y += -iA * rAX * rAY;
        K.col2.y += iA * rAX * rAX;
        K.col1.x += iB * rBY * rBY;
        K.col2.x += -iB * rBX * rBY;
        K.col1.y += -iB * rBX * rBY;
        K.col2.y += iB * rBX * rBX;
        K.GetInverse(this.m_linearMass);
        this.m_angularMass = iA + iB;
        if (this.m_angularMass > 0) {
          this.m_angularMass = 1 / this.m_angularMass;
        }
        if (step.warmStarting) {
          this.m_linearImpulse.x *= step.dtRatio;
          this.m_linearImpulse.y *= step.dtRatio;
          this.m_angularImpulse *= step.dtRatio;
          var P = this.m_linearImpulse;
          bA.m_linearVelocity.x -= mA * P.x;
          bA.m_linearVelocity.y -= mA * P.y;
          bA.m_angularVelocity -= iA * (rAX * P.y - rAY * P.x + this.m_angularImpulse);
          bB.m_linearVelocity.x += mB * P.x;
          bB.m_linearVelocity.y += mB * P.y;
          bB.m_angularVelocity += iB * (rBX * P.y - rBY * P.x + this.m_angularImpulse);
        } else {
          this.m_linearImpulse.SetZero();
          this.m_angularImpulse = 0;
        }
      };
      b2FrictionJoint.prototype.SolveVelocityConstraints = function(step) {
        var tMat;
        var tX = 0;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var vA = bA.m_linearVelocity;
        var wA = bA.m_angularVelocity;
        var vB = bB.m_linearVelocity;
        var wB = bB.m_angularVelocity;
        var mA = bA.m_invMass;
        var mB = bB.m_invMass;
        var iA = bA.m_invI;
        var iB = bB.m_invI;
        tMat = bA.m_xf.R;
        var rAX = this.m_localAnchorA.x - bA.m_sweep.localCenter.x;
        var rAY = this.m_localAnchorA.y - bA.m_sweep.localCenter.y;
        tX = tMat.col1.x * rAX + tMat.col2.x * rAY;
        rAY = tMat.col1.y * rAX + tMat.col2.y * rAY;
        rAX = tX;
        tMat = bB.m_xf.R;
        var rBX = this.m_localAnchorB.x - bB.m_sweep.localCenter.x;
        var rBY = this.m_localAnchorB.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * rBX + tMat.col2.x * rBY;
        rBY = tMat.col1.y * rBX + tMat.col2.y * rBY;
        rBX = tX;
        var maxImpulse = 0;
        {
          var Cdot = wB - wA;
          var impulse = -this.m_angularMass * Cdot;
          var oldImpulse = this.m_angularImpulse;
          maxImpulse = step.dt * this.m_maxTorque;
          this.m_angularImpulse = b2Math.Clamp(this.m_angularImpulse + impulse, -maxImpulse, maxImpulse);
          impulse = this.m_angularImpulse - oldImpulse;
          wA -= iA * impulse;
          wB += iB * impulse;
        }
        {
          var CdotX = vB.x - wB * rBY - vA.x + wA * rAY;
          var CdotY = vB.y + wB * rBX - vA.y - wA * rAX;
          var impulseV = b2Math.MulMV(this.m_linearMass, new b2Vec2(-CdotX, -CdotY));
          var oldImpulseV = this.m_linearImpulse.Copy();
          this.m_linearImpulse.Add(impulseV);
          maxImpulse = step.dt * this.m_maxForce;
          if (this.m_linearImpulse.LengthSquared() > maxImpulse * maxImpulse) {
            this.m_linearImpulse.Normalize();
            this.m_linearImpulse.Multiply(maxImpulse);
          }
          impulseV = b2Math.SubtractVV(this.m_linearImpulse, oldImpulseV);
          vA.x -= mA * impulseV.x;
          vA.y -= mA * impulseV.y;
          wA -= iA * (rAX * impulseV.y - rAY * impulseV.x);
          vB.x += mB * impulseV.x;
          vB.y += mB * impulseV.y;
          wB += iB * (rBX * impulseV.y - rBY * impulseV.x);
        }
        bA.m_angularVelocity = wA;
        bB.m_angularVelocity = wB;
      };
      b2FrictionJoint.prototype.SolvePositionConstraints = function(baumgarte) {
        if (baumgarte === void 0) baumgarte = 0;
        return true;
      };
      Box2D.inherit(b2FrictionJointDef, Box2D.Dynamics.Joints.b2JointDef);
      b2FrictionJointDef.prototype.__super = Box2D.Dynamics.Joints.b2JointDef.prototype;
      b2FrictionJointDef.b2FrictionJointDef = function() {
        Box2D.Dynamics.Joints.b2JointDef.b2JointDef.apply(this, arguments);
        this.localAnchorA = new b2Vec2();
        this.localAnchorB = new b2Vec2();
      };
      b2FrictionJointDef.prototype.b2FrictionJointDef = function() {
        this.__super.b2JointDef.call(this);
        this.type = b2Joint.e_frictionJoint;
        this.maxForce = 0;
        this.maxTorque = 0;
      };
      b2FrictionJointDef.prototype.Initialize = function(bA, bB, anchor) {
        this.bodyA = bA;
        this.bodyB = bB;
        this.localAnchorA.SetV(this.bodyA.GetLocalPoint(anchor));
        this.localAnchorB.SetV(this.bodyB.GetLocalPoint(anchor));
      };
      Box2D.inherit(b2GearJoint, Box2D.Dynamics.Joints.b2Joint);
      b2GearJoint.prototype.__super = Box2D.Dynamics.Joints.b2Joint.prototype;
      b2GearJoint.b2GearJoint = function() {
        Box2D.Dynamics.Joints.b2Joint.b2Joint.apply(this, arguments);
        this.m_groundAnchor1 = new b2Vec2();
        this.m_groundAnchor2 = new b2Vec2();
        this.m_localAnchor1 = new b2Vec2();
        this.m_localAnchor2 = new b2Vec2();
        this.m_J = new b2Jacobian();
      };
      b2GearJoint.prototype.GetAnchorA = function() {
        return this.m_bodyA.GetWorldPoint(this.m_localAnchor1);
      };
      b2GearJoint.prototype.GetAnchorB = function() {
        return this.m_bodyB.GetWorldPoint(this.m_localAnchor2);
      };
      b2GearJoint.prototype.GetReactionForce = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return new b2Vec2(inv_dt * this.m_impulse * this.m_J.linearB.x, inv_dt * this.m_impulse * this.m_J.linearB.y);
      };
      b2GearJoint.prototype.GetReactionTorque = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        var tMat = this.m_bodyB.m_xf.R;
        var rX = this.m_localAnchor1.x - this.m_bodyB.m_sweep.localCenter.x;
        var rY = this.m_localAnchor1.y - this.m_bodyB.m_sweep.localCenter.y;
        var tX = tMat.col1.x * rX + tMat.col2.x * rY;
        rY = tMat.col1.y * rX + tMat.col2.y * rY;
        rX = tX;
        var PX = this.m_impulse * this.m_J.linearB.x;
        var PY = this.m_impulse * this.m_J.linearB.y;
        return inv_dt * (this.m_impulse * this.m_J.angularB - rX * PY + rY * PX);
      };
      b2GearJoint.prototype.GetRatio = function() {
        return this.m_ratio;
      };
      b2GearJoint.prototype.SetRatio = function(ratio) {
        if (ratio === void 0) ratio = 0;
        this.m_ratio = ratio;
      };
      b2GearJoint.prototype.b2GearJoint = function(def) {
        this.__super.b2Joint.call(this, def);
        var type1 = parseInt(def.joint1.m_type);
        var type2 = parseInt(def.joint2.m_type);
        this.m_revolute1 = null;
        this.m_prismatic1 = null;
        this.m_revolute2 = null;
        this.m_prismatic2 = null;
        var coordinate1 = 0;
        var coordinate2 = 0;
        this.m_ground1 = def.joint1.GetBodyB();
        this.m_bodyA = def.joint1.GetBodyA();
        if (type1 == b2Joint.e_revoluteJoint) {
          this.m_revolute1 = def.joint1 instanceof b2RevoluteJoint ? def.joint1 : null;
          this.m_groundAnchor1.SetV(this.m_revolute1.m_localAnchor2);
          this.m_localAnchor1.SetV(this.m_revolute1.m_localAnchor1);
          coordinate1 = this.m_revolute1.GetJointAngleInverse();
        } else {
          this.m_prismatic1 = def.joint1 instanceof b2PrismaticJoint ? def.joint1 : null;
          this.m_groundAnchor1.SetV(this.m_prismatic1.m_localAnchor2);
          this.m_localAnchor1.SetV(this.m_prismatic1.m_localAnchor1);
          coordinate1 = this.m_prismatic1.GetJointTranslationInverse();
        }
        this.m_ground2 = def.joint2.GetBodyB();
        this.m_bodyB = def.joint2.GetBodyA();
        if (type2 == b2Joint.e_revoluteJoint) {
          this.m_revolute2 = def.joint2 instanceof b2RevoluteJoint ? def.joint2 : null;
          this.m_groundAnchor2.SetV(this.m_revolute2.m_localAnchor2);
          this.m_localAnchor2.SetV(this.m_revolute2.m_localAnchor1);
          coordinate2 = this.m_revolute2.GetJointAngleInverse();
        } else {
          this.m_prismatic2 = def.joint2 instanceof b2PrismaticJoint ? def.joint2 : null;
          this.m_groundAnchor2.SetV(this.m_prismatic2.m_localAnchor2);
          this.m_localAnchor2.SetV(this.m_prismatic2.m_localAnchor1);
          coordinate2 = this.m_prismatic2.GetJointTranslationInverse();
        }
        this.m_ratio = def.ratio;
        this.m_constant = coordinate1 + this.m_ratio * coordinate2;
        this.m_impulse = 0;
      };
      b2GearJoint.prototype.InitVelocityConstraints = function(step) {
        var g1 = this.m_ground1;
        var g2 = this.m_ground2;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var ugX = 0;
        var ugY = 0;
        var rX = 0;
        var rY = 0;
        var tMat;
        var tVec;
        var crug = 0;
        var tX = 0;
        var K = 0;
        this.m_J.SetZero();
        if (this.m_revolute1) {
          this.m_J.angularA = -1;
          K += bA.m_invI;
        } else {
          tMat = g1.m_xf.R;
          tVec = this.m_prismatic1.m_localXAxis1;
          ugX = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
          ugY = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
          tMat = bA.m_xf.R;
          rX = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
          rY = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
          tX = tMat.col1.x * rX + tMat.col2.x * rY;
          rY = tMat.col1.y * rX + tMat.col2.y * rY;
          rX = tX;
          crug = rX * ugY - rY * ugX;
          this.m_J.linearA.Set(-ugX, -ugY);
          this.m_J.angularA = -crug;
          K += bA.m_invMass + bA.m_invI * crug * crug;
        }
        if (this.m_revolute2) {
          this.m_J.angularB = -this.m_ratio;
          K += this.m_ratio * this.m_ratio * bB.m_invI;
        } else {
          tMat = g2.m_xf.R;
          tVec = this.m_prismatic2.m_localXAxis1;
          ugX = tMat.col1.x * tVec.x + tMat.col2.x * tVec.y;
          ugY = tMat.col1.y * tVec.x + tMat.col2.y * tVec.y;
          tMat = bB.m_xf.R;
          rX = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
          rY = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
          tX = tMat.col1.x * rX + tMat.col2.x * rY;
          rY = tMat.col1.y * rX + tMat.col2.y * rY;
          rX = tX;
          crug = rX * ugY - rY * ugX;
          this.m_J.linearB.Set(-this.m_ratio * ugX, -this.m_ratio * ugY);
          this.m_J.angularB = -this.m_ratio * crug;
          K += this.m_ratio * this.m_ratio * (bB.m_invMass + bB.m_invI * crug * crug);
        }
        this.m_mass = K > 0 ? 1 / K : 0;
        if (step.warmStarting) {
          bA.m_linearVelocity.x += bA.m_invMass * this.m_impulse * this.m_J.linearA.x;
          bA.m_linearVelocity.y += bA.m_invMass * this.m_impulse * this.m_J.linearA.y;
          bA.m_angularVelocity += bA.m_invI * this.m_impulse * this.m_J.angularA;
          bB.m_linearVelocity.x += bB.m_invMass * this.m_impulse * this.m_J.linearB.x;
          bB.m_linearVelocity.y += bB.m_invMass * this.m_impulse * this.m_J.linearB.y;
          bB.m_angularVelocity += bB.m_invI * this.m_impulse * this.m_J.angularB;
        } else {
          this.m_impulse = 0;
        }
      };
      b2GearJoint.prototype.SolveVelocityConstraints = function(step) {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var Cdot = this.m_J.Compute(bA.m_linearVelocity, bA.m_angularVelocity, bB.m_linearVelocity, bB.m_angularVelocity);
        var impulse = -this.m_mass * Cdot;
        this.m_impulse += impulse;
        bA.m_linearVelocity.x += bA.m_invMass * impulse * this.m_J.linearA.x;
        bA.m_linearVelocity.y += bA.m_invMass * impulse * this.m_J.linearA.y;
        bA.m_angularVelocity += bA.m_invI * impulse * this.m_J.angularA;
        bB.m_linearVelocity.x += bB.m_invMass * impulse * this.m_J.linearB.x;
        bB.m_linearVelocity.y += bB.m_invMass * impulse * this.m_J.linearB.y;
        bB.m_angularVelocity += bB.m_invI * impulse * this.m_J.angularB;
      };
      b2GearJoint.prototype.SolvePositionConstraints = function(baumgarte) {
        if (baumgarte === void 0) baumgarte = 0;
        var linearError = 0;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var coordinate1 = 0;
        var coordinate2 = 0;
        if (this.m_revolute1) {
          coordinate1 = this.m_revolute1.GetJointAngleInverse();
        } else {
          coordinate1 = this.m_prismatic1.GetJointTranslationInverse();
        }
        if (this.m_revolute2) {
          coordinate2 = this.m_revolute2.GetJointAngleInverse();
        } else {
          coordinate2 = this.m_prismatic2.GetJointTranslationInverse();
        }
        var C = this.m_constant - (coordinate1 + this.m_ratio * coordinate2);
        var impulse = -this.m_mass * C;
        bA.m_sweep.c.x += bA.m_invMass * impulse * this.m_J.linearA.x;
        bA.m_sweep.c.y += bA.m_invMass * impulse * this.m_J.linearA.y;
        bA.m_sweep.a += bA.m_invI * impulse * this.m_J.angularA;
        bB.m_sweep.c.x += bB.m_invMass * impulse * this.m_J.linearB.x;
        bB.m_sweep.c.y += bB.m_invMass * impulse * this.m_J.linearB.y;
        bB.m_sweep.a += bB.m_invI * impulse * this.m_J.angularB;
        bA.SynchronizeTransform();
        bB.SynchronizeTransform();
        return linearError < b2Settings.b2_linearSlop;
      };
      Box2D.inherit(b2GearJointDef, Box2D.Dynamics.Joints.b2JointDef);
      b2GearJointDef.prototype.__super = Box2D.Dynamics.Joints.b2JointDef.prototype;
      b2GearJointDef.b2GearJointDef = function() {
        Box2D.Dynamics.Joints.b2JointDef.b2JointDef.apply(this, arguments);
      };
      b2GearJointDef.prototype.b2GearJointDef = function() {
        this.__super.b2JointDef.call(this);
        this.type = b2Joint.e_gearJoint;
        this.joint1 = null;
        this.joint2 = null;
        this.ratio = 1;
      };
      b2Jacobian.b2Jacobian = function() {
        this.linearA = new b2Vec2();
        this.linearB = new b2Vec2();
      };
      b2Jacobian.prototype.SetZero = function() {
        this.linearA.SetZero();
        this.angularA = 0;
        this.linearB.SetZero();
        this.angularB = 0;
      };
      b2Jacobian.prototype.Set = function(x1, a1, x2, a2) {
        if (a1 === void 0) a1 = 0;
        if (a2 === void 0) a2 = 0;
        this.linearA.SetV(x1);
        this.angularA = a1;
        this.linearB.SetV(x2);
        this.angularB = a2;
      };
      b2Jacobian.prototype.Compute = function(x1, a1, x2, a2) {
        if (a1 === void 0) a1 = 0;
        if (a2 === void 0) a2 = 0;
        return this.linearA.x * x1.x + this.linearA.y * x1.y + this.angularA * a1 + (this.linearB.x * x2.x + this.linearB.y * x2.y) + this.angularB * a2;
      };
      b2Joint.b2Joint = function() {
        this.m_edgeA = new b2JointEdge();
        this.m_edgeB = new b2JointEdge();
        this.m_localCenterA = new b2Vec2();
        this.m_localCenterB = new b2Vec2();
      };
      b2Joint.prototype.GetType = function() {
        return this.m_type;
      };
      b2Joint.prototype.GetAnchorA = function() {
        return null;
      };
      b2Joint.prototype.GetAnchorB = function() {
        return null;
      };
      b2Joint.prototype.GetReactionForce = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return null;
      };
      b2Joint.prototype.GetReactionTorque = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return 0;
      };
      b2Joint.prototype.GetBodyA = function() {
        return this.m_bodyA;
      };
      b2Joint.prototype.GetBodyB = function() {
        return this.m_bodyB;
      };
      b2Joint.prototype.GetNext = function() {
        return this.m_next;
      };
      b2Joint.prototype.GetUserData = function() {
        return this.m_userData;
      };
      b2Joint.prototype.SetUserData = function(data) {
        this.m_userData = data;
      };
      b2Joint.prototype.IsActive = function() {
        return this.m_bodyA.IsActive() && this.m_bodyB.IsActive();
      };
      b2Joint.Create = function(def, allocator) {
        var joint = null;
        switch (def.type) {
          case b2Joint.e_distanceJoint:
            {
              joint = new b2DistanceJoint(def instanceof b2DistanceJointDef ? def : null);
            }
            break;
          case b2Joint.e_mouseJoint:
            {
              joint = new b2MouseJoint(def instanceof b2MouseJointDef ? def : null);
            }
            break;
          case b2Joint.e_prismaticJoint:
            {
              joint = new b2PrismaticJoint(def instanceof b2PrismaticJointDef ? def : null);
            }
            break;
          case b2Joint.e_revoluteJoint:
            {
              joint = new b2RevoluteJoint(def instanceof b2RevoluteJointDef ? def : null);
            }
            break;
          case b2Joint.e_pulleyJoint:
            {
              joint = new b2PulleyJoint(def instanceof b2PulleyJointDef ? def : null);
            }
            break;
          case b2Joint.e_gearJoint:
            {
              joint = new b2GearJoint(def instanceof b2GearJointDef ? def : null);
            }
            break;
          case b2Joint.e_lineJoint:
            {
              joint = new b2LineJoint(def instanceof b2LineJointDef ? def : null);
            }
            break;
          case b2Joint.e_weldJoint:
            {
              joint = new b2WeldJoint(def instanceof b2WeldJointDef ? def : null);
            }
            break;
          case b2Joint.e_frictionJoint:
            {
              joint = new b2FrictionJoint(def instanceof b2FrictionJointDef ? def : null);
            }
            break;
          default:
            break;
        }
        return joint;
      };
      b2Joint.Destroy = function(joint, allocator) {
      };
      b2Joint.prototype.b2Joint = function(def) {
        b2Settings.b2Assert(def.bodyA != def.bodyB);
        this.m_type = def.type;
        this.m_prev = null;
        this.m_next = null;
        this.m_bodyA = def.bodyA;
        this.m_bodyB = def.bodyB;
        this.m_collideConnected = def.collideConnected;
        this.m_islandFlag = false;
        this.m_userData = def.userData;
      };
      b2Joint.prototype.InitVelocityConstraints = function(step) {
      };
      b2Joint.prototype.SolveVelocityConstraints = function(step) {
      };
      b2Joint.prototype.FinalizeVelocityConstraints = function() {
      };
      b2Joint.prototype.SolvePositionConstraints = function(baumgarte) {
        if (baumgarte === void 0) baumgarte = 0;
        return false;
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.Joints.b2Joint.e_unknownJoint = 0;
        Box2D.Dynamics.Joints.b2Joint.e_revoluteJoint = 1;
        Box2D.Dynamics.Joints.b2Joint.e_prismaticJoint = 2;
        Box2D.Dynamics.Joints.b2Joint.e_distanceJoint = 3;
        Box2D.Dynamics.Joints.b2Joint.e_pulleyJoint = 4;
        Box2D.Dynamics.Joints.b2Joint.e_mouseJoint = 5;
        Box2D.Dynamics.Joints.b2Joint.e_gearJoint = 6;
        Box2D.Dynamics.Joints.b2Joint.e_lineJoint = 7;
        Box2D.Dynamics.Joints.b2Joint.e_weldJoint = 8;
        Box2D.Dynamics.Joints.b2Joint.e_frictionJoint = 9;
        Box2D.Dynamics.Joints.b2Joint.e_inactiveLimit = 0;
        Box2D.Dynamics.Joints.b2Joint.e_atLowerLimit = 1;
        Box2D.Dynamics.Joints.b2Joint.e_atUpperLimit = 2;
        Box2D.Dynamics.Joints.b2Joint.e_equalLimits = 3;
      });
      b2JointDef.b2JointDef = function() {
      };
      b2JointDef.prototype.b2JointDef = function() {
        this.type = b2Joint.e_unknownJoint;
        this.userData = null;
        this.bodyA = null;
        this.bodyB = null;
        this.collideConnected = false;
      };
      b2JointEdge.b2JointEdge = function() {
      };
      Box2D.inherit(b2LineJoint, Box2D.Dynamics.Joints.b2Joint);
      b2LineJoint.prototype.__super = Box2D.Dynamics.Joints.b2Joint.prototype;
      b2LineJoint.b2LineJoint = function() {
        Box2D.Dynamics.Joints.b2Joint.b2Joint.apply(this, arguments);
        this.m_localAnchor1 = new b2Vec2();
        this.m_localAnchor2 = new b2Vec2();
        this.m_localXAxis1 = new b2Vec2();
        this.m_localYAxis1 = new b2Vec2();
        this.m_axis = new b2Vec2();
        this.m_perp = new b2Vec2();
        this.m_K = new b2Mat22();
        this.m_impulse = new b2Vec2();
      };
      b2LineJoint.prototype.GetAnchorA = function() {
        return this.m_bodyA.GetWorldPoint(this.m_localAnchor1);
      };
      b2LineJoint.prototype.GetAnchorB = function() {
        return this.m_bodyB.GetWorldPoint(this.m_localAnchor2);
      };
      b2LineJoint.prototype.GetReactionForce = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return new b2Vec2(inv_dt * (this.m_impulse.x * this.m_perp.x + (this.m_motorImpulse + this.m_impulse.y) * this.m_axis.x), inv_dt * (this.m_impulse.x * this.m_perp.y + (this.m_motorImpulse + this.m_impulse.y) * this.m_axis.y));
      };
      b2LineJoint.prototype.GetReactionTorque = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return inv_dt * this.m_impulse.y;
      };
      b2LineJoint.prototype.GetJointTranslation = function() {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var tMat;
        var p1 = bA.GetWorldPoint(this.m_localAnchor1);
        var p2 = bB.GetWorldPoint(this.m_localAnchor2);
        var dX = p2.x - p1.x;
        var dY = p2.y - p1.y;
        var axis = bA.GetWorldVector(this.m_localXAxis1);
        var translation = axis.x * dX + axis.y * dY;
        return translation;
      };
      b2LineJoint.prototype.GetJointSpeed = function() {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var tMat;
        tMat = bA.m_xf.R;
        var r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
        var r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
        var tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
        r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
        r1X = tX;
        tMat = bB.m_xf.R;
        var r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
        var r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
        r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
        r2X = tX;
        var p1X = bA.m_sweep.c.x + r1X;
        var p1Y = bA.m_sweep.c.y + r1Y;
        var p2X = bB.m_sweep.c.x + r2X;
        var p2Y = bB.m_sweep.c.y + r2Y;
        var dX = p2X - p1X;
        var dY = p2Y - p1Y;
        var axis = bA.GetWorldVector(this.m_localXAxis1);
        var v1 = bA.m_linearVelocity;
        var v2 = bB.m_linearVelocity;
        var w1 = bA.m_angularVelocity;
        var w2 = bB.m_angularVelocity;
        var speed = dX * (-w1 * axis.y) + dY * (w1 * axis.x) + (axis.x * (v2.x + -w2 * r2Y - v1.x - -w1 * r1Y) + axis.y * (v2.y + w2 * r2X - v1.y - w1 * r1X));
        return speed;
      };
      b2LineJoint.prototype.IsLimitEnabled = function() {
        return this.m_enableLimit;
      };
      b2LineJoint.prototype.EnableLimit = function(flag) {
        this.m_bodyA.SetAwake(true);
        this.m_bodyB.SetAwake(true);
        this.m_enableLimit = flag;
      };
      b2LineJoint.prototype.GetLowerLimit = function() {
        return this.m_lowerTranslation;
      };
      b2LineJoint.prototype.GetUpperLimit = function() {
        return this.m_upperTranslation;
      };
      b2LineJoint.prototype.SetLimits = function(lower, upper) {
        if (lower === void 0) lower = 0;
        if (upper === void 0) upper = 0;
        this.m_bodyA.SetAwake(true);
        this.m_bodyB.SetAwake(true);
        this.m_lowerTranslation = lower;
        this.m_upperTranslation = upper;
      };
      b2LineJoint.prototype.IsMotorEnabled = function() {
        return this.m_enableMotor;
      };
      b2LineJoint.prototype.EnableMotor = function(flag) {
        this.m_bodyA.SetAwake(true);
        this.m_bodyB.SetAwake(true);
        this.m_enableMotor = flag;
      };
      b2LineJoint.prototype.SetMotorSpeed = function(speed) {
        if (speed === void 0) speed = 0;
        this.m_bodyA.SetAwake(true);
        this.m_bodyB.SetAwake(true);
        this.m_motorSpeed = speed;
      };
      b2LineJoint.prototype.GetMotorSpeed = function() {
        return this.m_motorSpeed;
      };
      b2LineJoint.prototype.SetMaxMotorForce = function(force) {
        if (force === void 0) force = 0;
        this.m_bodyA.SetAwake(true);
        this.m_bodyB.SetAwake(true);
        this.m_maxMotorForce = force;
      };
      b2LineJoint.prototype.GetMaxMotorForce = function() {
        return this.m_maxMotorForce;
      };
      b2LineJoint.prototype.GetMotorForce = function() {
        return this.m_motorImpulse;
      };
      b2LineJoint.prototype.b2LineJoint = function(def) {
        this.__super.b2Joint.call(this, def);
        var tMat;
        var tX = 0;
        var tY = 0;
        this.m_localAnchor1.SetV(def.localAnchorA);
        this.m_localAnchor2.SetV(def.localAnchorB);
        this.m_localXAxis1.SetV(def.localAxisA);
        this.m_localYAxis1.x = -this.m_localXAxis1.y;
        this.m_localYAxis1.y = this.m_localXAxis1.x;
        this.m_impulse.SetZero();
        this.m_motorMass = 0;
        this.m_motorImpulse = 0;
        this.m_lowerTranslation = def.lowerTranslation;
        this.m_upperTranslation = def.upperTranslation;
        this.m_maxMotorForce = def.maxMotorForce;
        this.m_motorSpeed = def.motorSpeed;
        this.m_enableLimit = def.enableLimit;
        this.m_enableMotor = def.enableMotor;
        this.m_limitState = b2Joint.e_inactiveLimit;
        this.m_axis.SetZero();
        this.m_perp.SetZero();
      };
      b2LineJoint.prototype.InitVelocityConstraints = function(step) {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var tMat;
        var tX = 0;
        this.m_localCenterA.SetV(bA.GetLocalCenter());
        this.m_localCenterB.SetV(bB.GetLocalCenter());
        var xf1 = bA.GetTransform();
        var xf2 = bB.GetTransform();
        tMat = bA.m_xf.R;
        var r1X = this.m_localAnchor1.x - this.m_localCenterA.x;
        var r1Y = this.m_localAnchor1.y - this.m_localCenterA.y;
        tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
        r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
        r1X = tX;
        tMat = bB.m_xf.R;
        var r2X = this.m_localAnchor2.x - this.m_localCenterB.x;
        var r2Y = this.m_localAnchor2.y - this.m_localCenterB.y;
        tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
        r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
        r2X = tX;
        var dX = bB.m_sweep.c.x + r2X - bA.m_sweep.c.x - r1X;
        var dY = bB.m_sweep.c.y + r2Y - bA.m_sweep.c.y - r1Y;
        this.m_invMassA = bA.m_invMass;
        this.m_invMassB = bB.m_invMass;
        this.m_invIA = bA.m_invI;
        this.m_invIB = bB.m_invI;
        {
          this.m_axis.SetV(b2Math.MulMV(xf1.R, this.m_localXAxis1));
          this.m_a1 = (dX + r1X) * this.m_axis.y - (dY + r1Y) * this.m_axis.x;
          this.m_a2 = r2X * this.m_axis.y - r2Y * this.m_axis.x;
          this.m_motorMass = this.m_invMassA + this.m_invMassB + this.m_invIA * this.m_a1 * this.m_a1 + this.m_invIB * this.m_a2 * this.m_a2;
          this.m_motorMass = this.m_motorMass > Number.MIN_VALUE ? 1 / this.m_motorMass : 0;
        }
        {
          this.m_perp.SetV(b2Math.MulMV(xf1.R, this.m_localYAxis1));
          this.m_s1 = (dX + r1X) * this.m_perp.y - (dY + r1Y) * this.m_perp.x;
          this.m_s2 = r2X * this.m_perp.y - r2Y * this.m_perp.x;
          var m1 = this.m_invMassA;
          var m2 = this.m_invMassB;
          var i1 = this.m_invIA;
          var i2 = this.m_invIB;
          this.m_K.col1.x = m1 + m2 + i1 * this.m_s1 * this.m_s1 + i2 * this.m_s2 * this.m_s2;
          this.m_K.col1.y = i1 * this.m_s1 * this.m_a1 + i2 * this.m_s2 * this.m_a2;
          this.m_K.col2.x = this.m_K.col1.y;
          this.m_K.col2.y = m1 + m2 + i1 * this.m_a1 * this.m_a1 + i2 * this.m_a2 * this.m_a2;
        }
        if (this.m_enableLimit) {
          var jointTransition = this.m_axis.x * dX + this.m_axis.y * dY;
          if (b2Math.Abs(this.m_upperTranslation - this.m_lowerTranslation) < 2 * b2Settings.b2_linearSlop) {
            this.m_limitState = b2Joint.e_equalLimits;
          } else if (jointTransition <= this.m_lowerTranslation) {
            if (this.m_limitState != b2Joint.e_atLowerLimit) {
              this.m_limitState = b2Joint.e_atLowerLimit;
              this.m_impulse.y = 0;
            }
          } else if (jointTransition >= this.m_upperTranslation) {
            if (this.m_limitState != b2Joint.e_atUpperLimit) {
              this.m_limitState = b2Joint.e_atUpperLimit;
              this.m_impulse.y = 0;
            }
          } else {
            this.m_limitState = b2Joint.e_inactiveLimit;
            this.m_impulse.y = 0;
          }
        } else {
          this.m_limitState = b2Joint.e_inactiveLimit;
        }
        if (this.m_enableMotor == false) {
          this.m_motorImpulse = 0;
        }
        if (step.warmStarting) {
          this.m_impulse.x *= step.dtRatio;
          this.m_impulse.y *= step.dtRatio;
          this.m_motorImpulse *= step.dtRatio;
          var PX = this.m_impulse.x * this.m_perp.x + (this.m_motorImpulse + this.m_impulse.y) * this.m_axis.x;
          var PY = this.m_impulse.x * this.m_perp.y + (this.m_motorImpulse + this.m_impulse.y) * this.m_axis.y;
          var L1 = this.m_impulse.x * this.m_s1 + (this.m_motorImpulse + this.m_impulse.y) * this.m_a1;
          var L2 = this.m_impulse.x * this.m_s2 + (this.m_motorImpulse + this.m_impulse.y) * this.m_a2;
          bA.m_linearVelocity.x -= this.m_invMassA * PX;
          bA.m_linearVelocity.y -= this.m_invMassA * PY;
          bA.m_angularVelocity -= this.m_invIA * L1;
          bB.m_linearVelocity.x += this.m_invMassB * PX;
          bB.m_linearVelocity.y += this.m_invMassB * PY;
          bB.m_angularVelocity += this.m_invIB * L2;
        } else {
          this.m_impulse.SetZero();
          this.m_motorImpulse = 0;
        }
      };
      b2LineJoint.prototype.SolveVelocityConstraints = function(step) {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var v1 = bA.m_linearVelocity;
        var w1 = bA.m_angularVelocity;
        var v2 = bB.m_linearVelocity;
        var w2 = bB.m_angularVelocity;
        var PX = 0;
        var PY = 0;
        var L1 = 0;
        var L2 = 0;
        if (this.m_enableMotor && this.m_limitState != b2Joint.e_equalLimits) {
          var Cdot = this.m_axis.x * (v2.x - v1.x) + this.m_axis.y * (v2.y - v1.y) + this.m_a2 * w2 - this.m_a1 * w1;
          var impulse = this.m_motorMass * (this.m_motorSpeed - Cdot);
          var oldImpulse = this.m_motorImpulse;
          var maxImpulse = step.dt * this.m_maxMotorForce;
          this.m_motorImpulse = b2Math.Clamp(this.m_motorImpulse + impulse, -maxImpulse, maxImpulse);
          impulse = this.m_motorImpulse - oldImpulse;
          PX = impulse * this.m_axis.x;
          PY = impulse * this.m_axis.y;
          L1 = impulse * this.m_a1;
          L2 = impulse * this.m_a2;
          v1.x -= this.m_invMassA * PX;
          v1.y -= this.m_invMassA * PY;
          w1 -= this.m_invIA * L1;
          v2.x += this.m_invMassB * PX;
          v2.y += this.m_invMassB * PY;
          w2 += this.m_invIB * L2;
        }
        var Cdot1 = this.m_perp.x * (v2.x - v1.x) + this.m_perp.y * (v2.y - v1.y) + this.m_s2 * w2 - this.m_s1 * w1;
        if (this.m_enableLimit && this.m_limitState != b2Joint.e_inactiveLimit) {
          var Cdot2 = this.m_axis.x * (v2.x - v1.x) + this.m_axis.y * (v2.y - v1.y) + this.m_a2 * w2 - this.m_a1 * w1;
          var f1 = this.m_impulse.Copy();
          var df = this.m_K.Solve(new b2Vec2(), -Cdot1, -Cdot2);
          this.m_impulse.Add(df);
          if (this.m_limitState == b2Joint.e_atLowerLimit) {
            this.m_impulse.y = b2Math.Max(this.m_impulse.y, 0);
          } else if (this.m_limitState == b2Joint.e_atUpperLimit) {
            this.m_impulse.y = b2Math.Min(this.m_impulse.y, 0);
          }
          var b = -Cdot1 - (this.m_impulse.y - f1.y) * this.m_K.col2.x;
          var f2r = 0;
          if (this.m_K.col1.x != 0) {
            f2r = b / this.m_K.col1.x + f1.x;
          } else {
            f2r = f1.x;
          }
          this.m_impulse.x = f2r;
          df.x = this.m_impulse.x - f1.x;
          df.y = this.m_impulse.y - f1.y;
          PX = df.x * this.m_perp.x + df.y * this.m_axis.x;
          PY = df.x * this.m_perp.y + df.y * this.m_axis.y;
          L1 = df.x * this.m_s1 + df.y * this.m_a1;
          L2 = df.x * this.m_s2 + df.y * this.m_a2;
          v1.x -= this.m_invMassA * PX;
          v1.y -= this.m_invMassA * PY;
          w1 -= this.m_invIA * L1;
          v2.x += this.m_invMassB * PX;
          v2.y += this.m_invMassB * PY;
          w2 += this.m_invIB * L2;
        } else {
          var df2 = 0;
          if (this.m_K.col1.x != 0) {
            df2 = -Cdot1 / this.m_K.col1.x;
          } else {
            df2 = 0;
          }
          this.m_impulse.x += df2;
          PX = df2 * this.m_perp.x;
          PY = df2 * this.m_perp.y;
          L1 = df2 * this.m_s1;
          L2 = df2 * this.m_s2;
          v1.x -= this.m_invMassA * PX;
          v1.y -= this.m_invMassA * PY;
          w1 -= this.m_invIA * L1;
          v2.x += this.m_invMassB * PX;
          v2.y += this.m_invMassB * PY;
          w2 += this.m_invIB * L2;
        }
        bA.m_linearVelocity.SetV(v1);
        bA.m_angularVelocity = w1;
        bB.m_linearVelocity.SetV(v2);
        bB.m_angularVelocity = w2;
      };
      b2LineJoint.prototype.SolvePositionConstraints = function(baumgarte) {
        if (baumgarte === void 0) baumgarte = 0;
        var limitC = 0;
        var oldLimitImpulse = 0;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var c1 = bA.m_sweep.c;
        var a1 = bA.m_sweep.a;
        var c2 = bB.m_sweep.c;
        var a2 = bB.m_sweep.a;
        var tMat;
        var tX = 0;
        var m1 = 0;
        var m2 = 0;
        var i1 = 0;
        var i2 = 0;
        var linearError = 0;
        var angularError = 0;
        var active = false;
        var C2 = 0;
        var R1 = b2Mat22.FromAngle(a1);
        var R2 = b2Mat22.FromAngle(a2);
        tMat = R1;
        var r1X = this.m_localAnchor1.x - this.m_localCenterA.x;
        var r1Y = this.m_localAnchor1.y - this.m_localCenterA.y;
        tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
        r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
        r1X = tX;
        tMat = R2;
        var r2X = this.m_localAnchor2.x - this.m_localCenterB.x;
        var r2Y = this.m_localAnchor2.y - this.m_localCenterB.y;
        tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
        r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
        r2X = tX;
        var dX = c2.x + r2X - c1.x - r1X;
        var dY = c2.y + r2Y - c1.y - r1Y;
        if (this.m_enableLimit) {
          this.m_axis = b2Math.MulMV(R1, this.m_localXAxis1);
          this.m_a1 = (dX + r1X) * this.m_axis.y - (dY + r1Y) * this.m_axis.x;
          this.m_a2 = r2X * this.m_axis.y - r2Y * this.m_axis.x;
          var translation = this.m_axis.x * dX + this.m_axis.y * dY;
          if (b2Math.Abs(this.m_upperTranslation - this.m_lowerTranslation) < 2 * b2Settings.b2_linearSlop) {
            C2 = b2Math.Clamp(translation, -b2Settings.b2_maxLinearCorrection, b2Settings.b2_maxLinearCorrection);
            linearError = b2Math.Abs(translation);
            active = true;
          } else if (translation <= this.m_lowerTranslation) {
            C2 = b2Math.Clamp(translation - this.m_lowerTranslation + b2Settings.b2_linearSlop, -b2Settings.b2_maxLinearCorrection, 0);
            linearError = this.m_lowerTranslation - translation;
            active = true;
          } else if (translation >= this.m_upperTranslation) {
            C2 = b2Math.Clamp(translation - this.m_upperTranslation + b2Settings.b2_linearSlop, 0, b2Settings.b2_maxLinearCorrection);
            linearError = translation - this.m_upperTranslation;
            active = true;
          }
        }
        this.m_perp = b2Math.MulMV(R1, this.m_localYAxis1);
        this.m_s1 = (dX + r1X) * this.m_perp.y - (dY + r1Y) * this.m_perp.x;
        this.m_s2 = r2X * this.m_perp.y - r2Y * this.m_perp.x;
        var impulse = new b2Vec2();
        var C1 = this.m_perp.x * dX + this.m_perp.y * dY;
        linearError = b2Math.Max(linearError, b2Math.Abs(C1));
        angularError = 0;
        if (active) {
          m1 = this.m_invMassA;
          m2 = this.m_invMassB;
          i1 = this.m_invIA;
          i2 = this.m_invIB;
          this.m_K.col1.x = m1 + m2 + i1 * this.m_s1 * this.m_s1 + i2 * this.m_s2 * this.m_s2;
          this.m_K.col1.y = i1 * this.m_s1 * this.m_a1 + i2 * this.m_s2 * this.m_a2;
          this.m_K.col2.x = this.m_K.col1.y;
          this.m_K.col2.y = m1 + m2 + i1 * this.m_a1 * this.m_a1 + i2 * this.m_a2 * this.m_a2;
          this.m_K.Solve(impulse, -C1, -C2);
        } else {
          m1 = this.m_invMassA;
          m2 = this.m_invMassB;
          i1 = this.m_invIA;
          i2 = this.m_invIB;
          var k11 = m1 + m2 + i1 * this.m_s1 * this.m_s1 + i2 * this.m_s2 * this.m_s2;
          var impulse1 = 0;
          if (k11 != 0) {
            impulse1 = -C1 / k11;
          } else {
            impulse1 = 0;
          }
          impulse.x = impulse1;
          impulse.y = 0;
        }
        var PX = impulse.x * this.m_perp.x + impulse.y * this.m_axis.x;
        var PY = impulse.x * this.m_perp.y + impulse.y * this.m_axis.y;
        var L1 = impulse.x * this.m_s1 + impulse.y * this.m_a1;
        var L2 = impulse.x * this.m_s2 + impulse.y * this.m_a2;
        c1.x -= this.m_invMassA * PX;
        c1.y -= this.m_invMassA * PY;
        a1 -= this.m_invIA * L1;
        c2.x += this.m_invMassB * PX;
        c2.y += this.m_invMassB * PY;
        a2 += this.m_invIB * L2;
        bA.m_sweep.a = a1;
        bB.m_sweep.a = a2;
        bA.SynchronizeTransform();
        bB.SynchronizeTransform();
        return linearError <= b2Settings.b2_linearSlop && angularError <= b2Settings.b2_angularSlop;
      };
      Box2D.inherit(b2LineJointDef, Box2D.Dynamics.Joints.b2JointDef);
      b2LineJointDef.prototype.__super = Box2D.Dynamics.Joints.b2JointDef.prototype;
      b2LineJointDef.b2LineJointDef = function() {
        Box2D.Dynamics.Joints.b2JointDef.b2JointDef.apply(this, arguments);
        this.localAnchorA = new b2Vec2();
        this.localAnchorB = new b2Vec2();
        this.localAxisA = new b2Vec2();
      };
      b2LineJointDef.prototype.b2LineJointDef = function() {
        this.__super.b2JointDef.call(this);
        this.type = b2Joint.e_lineJoint;
        this.localAxisA.Set(1, 0);
        this.enableLimit = false;
        this.lowerTranslation = 0;
        this.upperTranslation = 0;
        this.enableMotor = false;
        this.maxMotorForce = 0;
        this.motorSpeed = 0;
      };
      b2LineJointDef.prototype.Initialize = function(bA, bB, anchor, axis) {
        this.bodyA = bA;
        this.bodyB = bB;
        this.localAnchorA = this.bodyA.GetLocalPoint(anchor);
        this.localAnchorB = this.bodyB.GetLocalPoint(anchor);
        this.localAxisA = this.bodyA.GetLocalVector(axis);
      };
      Box2D.inherit(b2MouseJoint, Box2D.Dynamics.Joints.b2Joint);
      b2MouseJoint.prototype.__super = Box2D.Dynamics.Joints.b2Joint.prototype;
      b2MouseJoint.b2MouseJoint = function() {
        Box2D.Dynamics.Joints.b2Joint.b2Joint.apply(this, arguments);
        this.K = new b2Mat22();
        this.K1 = new b2Mat22();
        this.K2 = new b2Mat22();
        this.m_localAnchor = new b2Vec2();
        this.m_target = new b2Vec2();
        this.m_impulse = new b2Vec2();
        this.m_mass = new b2Mat22();
        this.m_C = new b2Vec2();
      };
      b2MouseJoint.prototype.GetAnchorA = function() {
        return this.m_target;
      };
      b2MouseJoint.prototype.GetAnchorB = function() {
        return this.m_bodyB.GetWorldPoint(this.m_localAnchor);
      };
      b2MouseJoint.prototype.GetReactionForce = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return new b2Vec2(inv_dt * this.m_impulse.x, inv_dt * this.m_impulse.y);
      };
      b2MouseJoint.prototype.GetReactionTorque = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return 0;
      };
      b2MouseJoint.prototype.GetTarget = function() {
        return this.m_target;
      };
      b2MouseJoint.prototype.SetTarget = function(target) {
        if (this.m_bodyB.IsAwake() == false) {
          this.m_bodyB.SetAwake(true);
        }
        this.m_target = target;
      };
      b2MouseJoint.prototype.GetMaxForce = function() {
        return this.m_maxForce;
      };
      b2MouseJoint.prototype.SetMaxForce = function(maxForce) {
        if (maxForce === void 0) maxForce = 0;
        this.m_maxForce = maxForce;
      };
      b2MouseJoint.prototype.GetFrequency = function() {
        return this.m_frequencyHz;
      };
      b2MouseJoint.prototype.SetFrequency = function(hz) {
        if (hz === void 0) hz = 0;
        this.m_frequencyHz = hz;
      };
      b2MouseJoint.prototype.GetDampingRatio = function() {
        return this.m_dampingRatio;
      };
      b2MouseJoint.prototype.SetDampingRatio = function(ratio) {
        if (ratio === void 0) ratio = 0;
        this.m_dampingRatio = ratio;
      };
      b2MouseJoint.prototype.b2MouseJoint = function(def) {
        this.__super.b2Joint.call(this, def);
        this.m_target.SetV(def.target);
        var tX = this.m_target.x - this.m_bodyB.m_xf.position.x;
        var tY = this.m_target.y - this.m_bodyB.m_xf.position.y;
        var tMat = this.m_bodyB.m_xf.R;
        this.m_localAnchor.x = tX * tMat.col1.x + tY * tMat.col1.y;
        this.m_localAnchor.y = tX * tMat.col2.x + tY * tMat.col2.y;
        this.m_maxForce = def.maxForce;
        this.m_impulse.SetZero();
        this.m_frequencyHz = def.frequencyHz;
        this.m_dampingRatio = def.dampingRatio;
        this.m_beta = 0;
        this.m_gamma = 0;
      };
      b2MouseJoint.prototype.InitVelocityConstraints = function(step) {
        var b = this.m_bodyB;
        var mass = b.GetMass();
        var omega = 2 * Math.PI * this.m_frequencyHz;
        var d = 2 * mass * this.m_dampingRatio * omega;
        var k = mass * omega * omega;
        this.m_gamma = step.dt * (d + step.dt * k);
        this.m_gamma = this.m_gamma != 0 ? 1 / this.m_gamma : 0;
        this.m_beta = step.dt * k * this.m_gamma;
        var tMat;
        tMat = b.m_xf.R;
        var rX = this.m_localAnchor.x - b.m_sweep.localCenter.x;
        var rY = this.m_localAnchor.y - b.m_sweep.localCenter.y;
        var tX = tMat.col1.x * rX + tMat.col2.x * rY;
        rY = tMat.col1.y * rX + tMat.col2.y * rY;
        rX = tX;
        var invMass = b.m_invMass;
        var invI = b.m_invI;
        this.K1.col1.x = invMass;
        this.K1.col2.x = 0;
        this.K1.col1.y = 0;
        this.K1.col2.y = invMass;
        this.K2.col1.x = invI * rY * rY;
        this.K2.col2.x = -invI * rX * rY;
        this.K2.col1.y = -invI * rX * rY;
        this.K2.col2.y = invI * rX * rX;
        this.K.SetM(this.K1);
        this.K.AddM(this.K2);
        this.K.col1.x += this.m_gamma;
        this.K.col2.y += this.m_gamma;
        this.K.GetInverse(this.m_mass);
        this.m_C.x = b.m_sweep.c.x + rX - this.m_target.x;
        this.m_C.y = b.m_sweep.c.y + rY - this.m_target.y;
        b.m_angularVelocity *= 0.98;
        this.m_impulse.x *= step.dtRatio;
        this.m_impulse.y *= step.dtRatio;
        b.m_linearVelocity.x += invMass * this.m_impulse.x;
        b.m_linearVelocity.y += invMass * this.m_impulse.y;
        b.m_angularVelocity += invI * (rX * this.m_impulse.y - rY * this.m_impulse.x);
      };
      b2MouseJoint.prototype.SolveVelocityConstraints = function(step) {
        var b = this.m_bodyB;
        var tMat;
        var tX = 0;
        var tY = 0;
        tMat = b.m_xf.R;
        var rX = this.m_localAnchor.x - b.m_sweep.localCenter.x;
        var rY = this.m_localAnchor.y - b.m_sweep.localCenter.y;
        tX = tMat.col1.x * rX + tMat.col2.x * rY;
        rY = tMat.col1.y * rX + tMat.col2.y * rY;
        rX = tX;
        var CdotX = b.m_linearVelocity.x + -b.m_angularVelocity * rY;
        var CdotY = b.m_linearVelocity.y + b.m_angularVelocity * rX;
        tMat = this.m_mass;
        tX = CdotX + this.m_beta * this.m_C.x + this.m_gamma * this.m_impulse.x;
        tY = CdotY + this.m_beta * this.m_C.y + this.m_gamma * this.m_impulse.y;
        var impulseX = -(tMat.col1.x * tX + tMat.col2.x * tY);
        var impulseY = -(tMat.col1.y * tX + tMat.col2.y * tY);
        var oldImpulseX = this.m_impulse.x;
        var oldImpulseY = this.m_impulse.y;
        this.m_impulse.x += impulseX;
        this.m_impulse.y += impulseY;
        var maxImpulse = step.dt * this.m_maxForce;
        if (this.m_impulse.LengthSquared() > maxImpulse * maxImpulse) {
          this.m_impulse.Multiply(maxImpulse / this.m_impulse.Length());
        }
        impulseX = this.m_impulse.x - oldImpulseX;
        impulseY = this.m_impulse.y - oldImpulseY;
        b.m_linearVelocity.x += b.m_invMass * impulseX;
        b.m_linearVelocity.y += b.m_invMass * impulseY;
        b.m_angularVelocity += b.m_invI * (rX * impulseY - rY * impulseX);
      };
      b2MouseJoint.prototype.SolvePositionConstraints = function(baumgarte) {
        if (baumgarte === void 0) baumgarte = 0;
        return true;
      };
      Box2D.inherit(b2MouseJointDef, Box2D.Dynamics.Joints.b2JointDef);
      b2MouseJointDef.prototype.__super = Box2D.Dynamics.Joints.b2JointDef.prototype;
      b2MouseJointDef.b2MouseJointDef = function() {
        Box2D.Dynamics.Joints.b2JointDef.b2JointDef.apply(this, arguments);
        this.target = new b2Vec2();
      };
      b2MouseJointDef.prototype.b2MouseJointDef = function() {
        this.__super.b2JointDef.call(this);
        this.type = b2Joint.e_mouseJoint;
        this.maxForce = 0;
        this.frequencyHz = 5;
        this.dampingRatio = 0.7;
      };
      Box2D.inherit(b2PrismaticJoint, Box2D.Dynamics.Joints.b2Joint);
      b2PrismaticJoint.prototype.__super = Box2D.Dynamics.Joints.b2Joint.prototype;
      b2PrismaticJoint.b2PrismaticJoint = function() {
        Box2D.Dynamics.Joints.b2Joint.b2Joint.apply(this, arguments);
        this.m_localAnchor1 = new b2Vec2();
        this.m_localAnchor2 = new b2Vec2();
        this.m_localXAxis1 = new b2Vec2();
        this.m_localYAxis1 = new b2Vec2();
        this.m_axis = new b2Vec2();
        this.m_perp = new b2Vec2();
        this.m_K = new b2Mat33();
        this.m_impulse = new b2Vec3();
      };
      b2PrismaticJoint.prototype.GetAnchorA = function() {
        return this.m_bodyA.GetWorldPoint(this.m_localAnchor1);
      };
      b2PrismaticJoint.prototype.GetAnchorB = function() {
        return this.m_bodyB.GetWorldPoint(this.m_localAnchor2);
      };
      b2PrismaticJoint.prototype.GetReactionForce = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return new b2Vec2(inv_dt * (this.m_impulse.x * this.m_perp.x + (this.m_motorImpulse + this.m_impulse.z) * this.m_axis.x), inv_dt * (this.m_impulse.x * this.m_perp.y + (this.m_motorImpulse + this.m_impulse.z) * this.m_axis.y));
      };
      b2PrismaticJoint.prototype.GetReactionTorque = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return inv_dt * this.m_impulse.y;
      };
      b2PrismaticJoint.prototype.GetJointTranslation = function() {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var tMat;
        var p1 = bA.GetWorldPoint(this.m_localAnchor1);
        var p2 = bB.GetWorldPoint(this.m_localAnchor2);
        var dX = p2.x - p1.x;
        var dY = p2.y - p1.y;
        var axis = bA.GetWorldVector(this.m_localXAxis1);
        var translation = axis.x * dX + axis.y * dY;
        return translation;
      };
      b2PrismaticJoint.prototype.GetJointTranslationInverse = function() {
        var bA = this.m_bodyB;
        var bB = this.m_bodyA;
        var tMat;
        var p1 = bA.GetWorldPoint(this.m_localAnchor1);
        var p2 = bB.GetWorldPoint(this.m_localAnchor2);
        var dX = p2.x - p1.x;
        var dY = p2.y - p1.y;
        var axis = bA.GetWorldVector(this.m_localXAxis1);
        var translation = axis.x * dX + axis.y * dY;
        return translation;
      };
      b2PrismaticJoint.prototype.GetJointSpeed = function() {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var tMat;
        tMat = bA.m_xf.R;
        var r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
        var r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
        var tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
        r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
        r1X = tX;
        tMat = bB.m_xf.R;
        var r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
        var r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
        r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
        r2X = tX;
        var p1X = bA.m_sweep.c.x + r1X;
        var p1Y = bA.m_sweep.c.y + r1Y;
        var p2X = bB.m_sweep.c.x + r2X;
        var p2Y = bB.m_sweep.c.y + r2Y;
        var dX = p2X - p1X;
        var dY = p2Y - p1Y;
        var axis = bA.GetWorldVector(this.m_localXAxis1);
        var v1 = bA.m_linearVelocity;
        var v2 = bB.m_linearVelocity;
        var w1 = bA.m_angularVelocity;
        var w2 = bB.m_angularVelocity;
        var speed = dX * (-w1 * axis.y) + dY * (w1 * axis.x) + (axis.x * (v2.x + -w2 * r2Y - v1.x - -w1 * r1Y) + axis.y * (v2.y + w2 * r2X - v1.y - w1 * r1X));
        return speed;
      };
      b2PrismaticJoint.prototype.IsLimitEnabled = function() {
        return this.m_enableLimit;
      };
      b2PrismaticJoint.prototype.EnableLimit = function(flag) {
        this.m_bodyA.SetAwake(true);
        this.m_bodyB.SetAwake(true);
        this.m_enableLimit = flag;
      };
      b2PrismaticJoint.prototype.GetLowerLimit = function() {
        return this.m_lowerTranslation;
      };
      b2PrismaticJoint.prototype.GetUpperLimit = function() {
        return this.m_upperTranslation;
      };
      b2PrismaticJoint.prototype.SetLimits = function(lower, upper) {
        if (lower === void 0) lower = 0;
        if (upper === void 0) upper = 0;
        this.m_bodyA.SetAwake(true);
        this.m_bodyB.SetAwake(true);
        this.m_lowerTranslation = lower;
        this.m_upperTranslation = upper;
      };
      b2PrismaticJoint.prototype.IsMotorEnabled = function() {
        return this.m_enableMotor;
      };
      b2PrismaticJoint.prototype.EnableMotor = function(flag) {
        this.m_bodyA.SetAwake(true);
        this.m_bodyB.SetAwake(true);
        this.m_enableMotor = flag;
      };
      b2PrismaticJoint.prototype.SetMotorSpeed = function(speed) {
        if (speed === void 0) speed = 0;
        this.m_bodyA.SetAwake(true);
        this.m_bodyB.SetAwake(true);
        this.m_motorSpeed = speed;
      };
      b2PrismaticJoint.prototype.GetMotorSpeed = function() {
        return this.m_motorSpeed;
      };
      b2PrismaticJoint.prototype.SetMaxMotorForce = function(force) {
        if (force === void 0) force = 0;
        this.m_bodyA.SetAwake(true);
        this.m_bodyB.SetAwake(true);
        this.m_maxMotorForce = force;
      };
      b2PrismaticJoint.prototype.GetMotorForce = function() {
        return this.m_motorImpulse;
      };
      b2PrismaticJoint.prototype.b2PrismaticJoint = function(def) {
        this.__super.b2Joint.call(this, def);
        var tMat;
        var tX = 0;
        var tY = 0;
        this.m_localAnchor1.SetV(def.localAnchorA);
        this.m_localAnchor2.SetV(def.localAnchorB);
        this.m_localXAxis1.SetV(def.localAxisA);
        this.m_localYAxis1.x = -this.m_localXAxis1.y;
        this.m_localYAxis1.y = this.m_localXAxis1.x;
        this.m_refAngle = def.referenceAngle;
        this.m_impulse.SetZero();
        this.m_motorMass = 0;
        this.m_motorImpulse = 0;
        this.m_lowerTranslation = def.lowerTranslation;
        this.m_upperTranslation = def.upperTranslation;
        this.m_maxMotorForce = def.maxMotorForce;
        this.m_motorSpeed = def.motorSpeed;
        this.m_enableLimit = def.enableLimit;
        this.m_enableMotor = def.enableMotor;
        this.m_limitState = b2Joint.e_inactiveLimit;
        this.m_axis.SetZero();
        this.m_perp.SetZero();
      };
      b2PrismaticJoint.prototype.InitVelocityConstraints = function(step) {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var tMat;
        var tX = 0;
        this.m_localCenterA.SetV(bA.GetLocalCenter());
        this.m_localCenterB.SetV(bB.GetLocalCenter());
        var xf1 = bA.GetTransform();
        var xf2 = bB.GetTransform();
        tMat = bA.m_xf.R;
        var r1X = this.m_localAnchor1.x - this.m_localCenterA.x;
        var r1Y = this.m_localAnchor1.y - this.m_localCenterA.y;
        tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
        r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
        r1X = tX;
        tMat = bB.m_xf.R;
        var r2X = this.m_localAnchor2.x - this.m_localCenterB.x;
        var r2Y = this.m_localAnchor2.y - this.m_localCenterB.y;
        tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
        r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
        r2X = tX;
        var dX = bB.m_sweep.c.x + r2X - bA.m_sweep.c.x - r1X;
        var dY = bB.m_sweep.c.y + r2Y - bA.m_sweep.c.y - r1Y;
        this.m_invMassA = bA.m_invMass;
        this.m_invMassB = bB.m_invMass;
        this.m_invIA = bA.m_invI;
        this.m_invIB = bB.m_invI;
        {
          this.m_axis.SetV(b2Math.MulMV(xf1.R, this.m_localXAxis1));
          this.m_a1 = (dX + r1X) * this.m_axis.y - (dY + r1Y) * this.m_axis.x;
          this.m_a2 = r2X * this.m_axis.y - r2Y * this.m_axis.x;
          this.m_motorMass = this.m_invMassA + this.m_invMassB + this.m_invIA * this.m_a1 * this.m_a1 + this.m_invIB * this.m_a2 * this.m_a2;
          if (this.m_motorMass > Number.MIN_VALUE) this.m_motorMass = 1 / this.m_motorMass;
        }
        {
          this.m_perp.SetV(b2Math.MulMV(xf1.R, this.m_localYAxis1));
          this.m_s1 = (dX + r1X) * this.m_perp.y - (dY + r1Y) * this.m_perp.x;
          this.m_s2 = r2X * this.m_perp.y - r2Y * this.m_perp.x;
          var m1 = this.m_invMassA;
          var m2 = this.m_invMassB;
          var i1 = this.m_invIA;
          var i2 = this.m_invIB;
          this.m_K.col1.x = m1 + m2 + i1 * this.m_s1 * this.m_s1 + i2 * this.m_s2 * this.m_s2;
          this.m_K.col1.y = i1 * this.m_s1 + i2 * this.m_s2;
          this.m_K.col1.z = i1 * this.m_s1 * this.m_a1 + i2 * this.m_s2 * this.m_a2;
          this.m_K.col2.x = this.m_K.col1.y;
          this.m_K.col2.y = i1 + i2;
          this.m_K.col2.z = i1 * this.m_a1 + i2 * this.m_a2;
          this.m_K.col3.x = this.m_K.col1.z;
          this.m_K.col3.y = this.m_K.col2.z;
          this.m_K.col3.z = m1 + m2 + i1 * this.m_a1 * this.m_a1 + i2 * this.m_a2 * this.m_a2;
        }
        if (this.m_enableLimit) {
          var jointTransition = this.m_axis.x * dX + this.m_axis.y * dY;
          if (b2Math.Abs(this.m_upperTranslation - this.m_lowerTranslation) < 2 * b2Settings.b2_linearSlop) {
            this.m_limitState = b2Joint.e_equalLimits;
          } else if (jointTransition <= this.m_lowerTranslation) {
            if (this.m_limitState != b2Joint.e_atLowerLimit) {
              this.m_limitState = b2Joint.e_atLowerLimit;
              this.m_impulse.z = 0;
            }
          } else if (jointTransition >= this.m_upperTranslation) {
            if (this.m_limitState != b2Joint.e_atUpperLimit) {
              this.m_limitState = b2Joint.e_atUpperLimit;
              this.m_impulse.z = 0;
            }
          } else {
            this.m_limitState = b2Joint.e_inactiveLimit;
            this.m_impulse.z = 0;
          }
        } else {
          this.m_limitState = b2Joint.e_inactiveLimit;
        }
        if (this.m_enableMotor == false) {
          this.m_motorImpulse = 0;
        }
        if (step.warmStarting) {
          this.m_impulse.x *= step.dtRatio;
          this.m_impulse.y *= step.dtRatio;
          this.m_motorImpulse *= step.dtRatio;
          var PX = this.m_impulse.x * this.m_perp.x + (this.m_motorImpulse + this.m_impulse.z) * this.m_axis.x;
          var PY = this.m_impulse.x * this.m_perp.y + (this.m_motorImpulse + this.m_impulse.z) * this.m_axis.y;
          var L1 = this.m_impulse.x * this.m_s1 + this.m_impulse.y + (this.m_motorImpulse + this.m_impulse.z) * this.m_a1;
          var L2 = this.m_impulse.x * this.m_s2 + this.m_impulse.y + (this.m_motorImpulse + this.m_impulse.z) * this.m_a2;
          bA.m_linearVelocity.x -= this.m_invMassA * PX;
          bA.m_linearVelocity.y -= this.m_invMassA * PY;
          bA.m_angularVelocity -= this.m_invIA * L1;
          bB.m_linearVelocity.x += this.m_invMassB * PX;
          bB.m_linearVelocity.y += this.m_invMassB * PY;
          bB.m_angularVelocity += this.m_invIB * L2;
        } else {
          this.m_impulse.SetZero();
          this.m_motorImpulse = 0;
        }
      };
      b2PrismaticJoint.prototype.SolveVelocityConstraints = function(step) {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var v1 = bA.m_linearVelocity;
        var w1 = bA.m_angularVelocity;
        var v2 = bB.m_linearVelocity;
        var w2 = bB.m_angularVelocity;
        var PX = 0;
        var PY = 0;
        var L1 = 0;
        var L2 = 0;
        if (this.m_enableMotor && this.m_limitState != b2Joint.e_equalLimits) {
          var Cdot = this.m_axis.x * (v2.x - v1.x) + this.m_axis.y * (v2.y - v1.y) + this.m_a2 * w2 - this.m_a1 * w1;
          var impulse = this.m_motorMass * (this.m_motorSpeed - Cdot);
          var oldImpulse = this.m_motorImpulse;
          var maxImpulse = step.dt * this.m_maxMotorForce;
          this.m_motorImpulse = b2Math.Clamp(this.m_motorImpulse + impulse, -maxImpulse, maxImpulse);
          impulse = this.m_motorImpulse - oldImpulse;
          PX = impulse * this.m_axis.x;
          PY = impulse * this.m_axis.y;
          L1 = impulse * this.m_a1;
          L2 = impulse * this.m_a2;
          v1.x -= this.m_invMassA * PX;
          v1.y -= this.m_invMassA * PY;
          w1 -= this.m_invIA * L1;
          v2.x += this.m_invMassB * PX;
          v2.y += this.m_invMassB * PY;
          w2 += this.m_invIB * L2;
        }
        var Cdot1X = this.m_perp.x * (v2.x - v1.x) + this.m_perp.y * (v2.y - v1.y) + this.m_s2 * w2 - this.m_s1 * w1;
        var Cdot1Y = w2 - w1;
        if (this.m_enableLimit && this.m_limitState != b2Joint.e_inactiveLimit) {
          var Cdot2 = this.m_axis.x * (v2.x - v1.x) + this.m_axis.y * (v2.y - v1.y) + this.m_a2 * w2 - this.m_a1 * w1;
          var f1 = this.m_impulse.Copy();
          var df = this.m_K.Solve33(new b2Vec3(), -Cdot1X, -Cdot1Y, -Cdot2);
          this.m_impulse.Add(df);
          if (this.m_limitState == b2Joint.e_atLowerLimit) {
            this.m_impulse.z = b2Math.Max(this.m_impulse.z, 0);
          } else if (this.m_limitState == b2Joint.e_atUpperLimit) {
            this.m_impulse.z = b2Math.Min(this.m_impulse.z, 0);
          }
          var bX = -Cdot1X - (this.m_impulse.z - f1.z) * this.m_K.col3.x;
          var bY = -Cdot1Y - (this.m_impulse.z - f1.z) * this.m_K.col3.y;
          var f2r = this.m_K.Solve22(new b2Vec2(), bX, bY);
          f2r.x += f1.x;
          f2r.y += f1.y;
          this.m_impulse.x = f2r.x;
          this.m_impulse.y = f2r.y;
          df.x = this.m_impulse.x - f1.x;
          df.y = this.m_impulse.y - f1.y;
          df.z = this.m_impulse.z - f1.z;
          PX = df.x * this.m_perp.x + df.z * this.m_axis.x;
          PY = df.x * this.m_perp.y + df.z * this.m_axis.y;
          L1 = df.x * this.m_s1 + df.y + df.z * this.m_a1;
          L2 = df.x * this.m_s2 + df.y + df.z * this.m_a2;
          v1.x -= this.m_invMassA * PX;
          v1.y -= this.m_invMassA * PY;
          w1 -= this.m_invIA * L1;
          v2.x += this.m_invMassB * PX;
          v2.y += this.m_invMassB * PY;
          w2 += this.m_invIB * L2;
        } else {
          var df2 = this.m_K.Solve22(new b2Vec2(), -Cdot1X, -Cdot1Y);
          this.m_impulse.x += df2.x;
          this.m_impulse.y += df2.y;
          PX = df2.x * this.m_perp.x;
          PY = df2.x * this.m_perp.y;
          L1 = df2.x * this.m_s1 + df2.y;
          L2 = df2.x * this.m_s2 + df2.y;
          v1.x -= this.m_invMassA * PX;
          v1.y -= this.m_invMassA * PY;
          w1 -= this.m_invIA * L1;
          v2.x += this.m_invMassB * PX;
          v2.y += this.m_invMassB * PY;
          w2 += this.m_invIB * L2;
        }
        bA.m_linearVelocity.SetV(v1);
        bA.m_angularVelocity = w1;
        bB.m_linearVelocity.SetV(v2);
        bB.m_angularVelocity = w2;
      };
      b2PrismaticJoint.prototype.SolvePositionConstraints = function(baumgarte) {
        if (baumgarte === void 0) baumgarte = 0;
        var limitC = 0;
        var oldLimitImpulse = 0;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var c1 = bA.m_sweep.c;
        var a1 = bA.m_sweep.a;
        var c2 = bB.m_sweep.c;
        var a2 = bB.m_sweep.a;
        var tMat;
        var tX = 0;
        var m1 = 0;
        var m2 = 0;
        var i1 = 0;
        var i2 = 0;
        var linearError = 0;
        var angularError = 0;
        var active = false;
        var C2 = 0;
        var R1 = b2Mat22.FromAngle(a1);
        var R2 = b2Mat22.FromAngle(a2);
        tMat = R1;
        var r1X = this.m_localAnchor1.x - this.m_localCenterA.x;
        var r1Y = this.m_localAnchor1.y - this.m_localCenterA.y;
        tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
        r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
        r1X = tX;
        tMat = R2;
        var r2X = this.m_localAnchor2.x - this.m_localCenterB.x;
        var r2Y = this.m_localAnchor2.y - this.m_localCenterB.y;
        tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
        r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
        r2X = tX;
        var dX = c2.x + r2X - c1.x - r1X;
        var dY = c2.y + r2Y - c1.y - r1Y;
        if (this.m_enableLimit) {
          this.m_axis = b2Math.MulMV(R1, this.m_localXAxis1);
          this.m_a1 = (dX + r1X) * this.m_axis.y - (dY + r1Y) * this.m_axis.x;
          this.m_a2 = r2X * this.m_axis.y - r2Y * this.m_axis.x;
          var translation = this.m_axis.x * dX + this.m_axis.y * dY;
          if (b2Math.Abs(this.m_upperTranslation - this.m_lowerTranslation) < 2 * b2Settings.b2_linearSlop) {
            C2 = b2Math.Clamp(translation, -b2Settings.b2_maxLinearCorrection, b2Settings.b2_maxLinearCorrection);
            linearError = b2Math.Abs(translation);
            active = true;
          } else if (translation <= this.m_lowerTranslation) {
            C2 = b2Math.Clamp(translation - this.m_lowerTranslation + b2Settings.b2_linearSlop, -b2Settings.b2_maxLinearCorrection, 0);
            linearError = this.m_lowerTranslation - translation;
            active = true;
          } else if (translation >= this.m_upperTranslation) {
            C2 = b2Math.Clamp(translation - this.m_upperTranslation + b2Settings.b2_linearSlop, 0, b2Settings.b2_maxLinearCorrection);
            linearError = translation - this.m_upperTranslation;
            active = true;
          }
        }
        this.m_perp = b2Math.MulMV(R1, this.m_localYAxis1);
        this.m_s1 = (dX + r1X) * this.m_perp.y - (dY + r1Y) * this.m_perp.x;
        this.m_s2 = r2X * this.m_perp.y - r2Y * this.m_perp.x;
        var impulse = new b2Vec3();
        var C1X = this.m_perp.x * dX + this.m_perp.y * dY;
        var C1Y = a2 - a1 - this.m_refAngle;
        linearError = b2Math.Max(linearError, b2Math.Abs(C1X));
        angularError = b2Math.Abs(C1Y);
        if (active) {
          m1 = this.m_invMassA;
          m2 = this.m_invMassB;
          i1 = this.m_invIA;
          i2 = this.m_invIB;
          this.m_K.col1.x = m1 + m2 + i1 * this.m_s1 * this.m_s1 + i2 * this.m_s2 * this.m_s2;
          this.m_K.col1.y = i1 * this.m_s1 + i2 * this.m_s2;
          this.m_K.col1.z = i1 * this.m_s1 * this.m_a1 + i2 * this.m_s2 * this.m_a2;
          this.m_K.col2.x = this.m_K.col1.y;
          this.m_K.col2.y = i1 + i2;
          this.m_K.col2.z = i1 * this.m_a1 + i2 * this.m_a2;
          this.m_K.col3.x = this.m_K.col1.z;
          this.m_K.col3.y = this.m_K.col2.z;
          this.m_K.col3.z = m1 + m2 + i1 * this.m_a1 * this.m_a1 + i2 * this.m_a2 * this.m_a2;
          this.m_K.Solve33(impulse, -C1X, -C1Y, -C2);
        } else {
          m1 = this.m_invMassA;
          m2 = this.m_invMassB;
          i1 = this.m_invIA;
          i2 = this.m_invIB;
          var k11 = m1 + m2 + i1 * this.m_s1 * this.m_s1 + i2 * this.m_s2 * this.m_s2;
          var k12 = i1 * this.m_s1 + i2 * this.m_s2;
          var k22 = i1 + i2;
          this.m_K.col1.Set(k11, k12, 0);
          this.m_K.col2.Set(k12, k22, 0);
          var impulse1 = this.m_K.Solve22(new b2Vec2(), -C1X, -C1Y);
          impulse.x = impulse1.x;
          impulse.y = impulse1.y;
          impulse.z = 0;
        }
        var PX = impulse.x * this.m_perp.x + impulse.z * this.m_axis.x;
        var PY = impulse.x * this.m_perp.y + impulse.z * this.m_axis.y;
        var L1 = impulse.x * this.m_s1 + impulse.y + impulse.z * this.m_a1;
        var L2 = impulse.x * this.m_s2 + impulse.y + impulse.z * this.m_a2;
        c1.x -= this.m_invMassA * PX;
        c1.y -= this.m_invMassA * PY;
        a1 -= this.m_invIA * L1;
        c2.x += this.m_invMassB * PX;
        c2.y += this.m_invMassB * PY;
        a2 += this.m_invIB * L2;
        bA.m_sweep.a = a1;
        bB.m_sweep.a = a2;
        bA.SynchronizeTransform();
        bB.SynchronizeTransform();
        return linearError <= b2Settings.b2_linearSlop && angularError <= b2Settings.b2_angularSlop;
      };
      Box2D.inherit(b2PrismaticJointDef, Box2D.Dynamics.Joints.b2JointDef);
      b2PrismaticJointDef.prototype.__super = Box2D.Dynamics.Joints.b2JointDef.prototype;
      b2PrismaticJointDef.b2PrismaticJointDef = function() {
        Box2D.Dynamics.Joints.b2JointDef.b2JointDef.apply(this, arguments);
        this.localAnchorA = new b2Vec2();
        this.localAnchorB = new b2Vec2();
        this.localAxisA = new b2Vec2();
      };
      b2PrismaticJointDef.prototype.b2PrismaticJointDef = function() {
        this.__super.b2JointDef.call(this);
        this.type = b2Joint.e_prismaticJoint;
        this.localAxisA.Set(1, 0);
        this.referenceAngle = 0;
        this.enableLimit = false;
        this.lowerTranslation = 0;
        this.upperTranslation = 0;
        this.enableMotor = false;
        this.maxMotorForce = 0;
        this.motorSpeed = 0;
      };
      b2PrismaticJointDef.prototype.Initialize = function(bA, bB, anchor, axis) {
        this.bodyA = bA;
        this.bodyB = bB;
        this.localAnchorA = this.bodyA.GetLocalPoint(anchor);
        this.localAnchorB = this.bodyB.GetLocalPoint(anchor);
        this.localAxisA = this.bodyA.GetLocalVector(axis);
        this.referenceAngle = this.bodyB.GetAngle() - this.bodyA.GetAngle();
      };
      Box2D.inherit(b2PulleyJoint, Box2D.Dynamics.Joints.b2Joint);
      b2PulleyJoint.prototype.__super = Box2D.Dynamics.Joints.b2Joint.prototype;
      b2PulleyJoint.b2PulleyJoint = function() {
        Box2D.Dynamics.Joints.b2Joint.b2Joint.apply(this, arguments);
        this.m_groundAnchor1 = new b2Vec2();
        this.m_groundAnchor2 = new b2Vec2();
        this.m_localAnchor1 = new b2Vec2();
        this.m_localAnchor2 = new b2Vec2();
        this.m_u1 = new b2Vec2();
        this.m_u2 = new b2Vec2();
      };
      b2PulleyJoint.prototype.GetAnchorA = function() {
        return this.m_bodyA.GetWorldPoint(this.m_localAnchor1);
      };
      b2PulleyJoint.prototype.GetAnchorB = function() {
        return this.m_bodyB.GetWorldPoint(this.m_localAnchor2);
      };
      b2PulleyJoint.prototype.GetReactionForce = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return new b2Vec2(inv_dt * this.m_impulse * this.m_u2.x, inv_dt * this.m_impulse * this.m_u2.y);
      };
      b2PulleyJoint.prototype.GetReactionTorque = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return 0;
      };
      b2PulleyJoint.prototype.GetGroundAnchorA = function() {
        var a = this.m_ground.m_xf.position.Copy();
        a.Add(this.m_groundAnchor1);
        return a;
      };
      b2PulleyJoint.prototype.GetGroundAnchorB = function() {
        var a = this.m_ground.m_xf.position.Copy();
        a.Add(this.m_groundAnchor2);
        return a;
      };
      b2PulleyJoint.prototype.GetLength1 = function() {
        var p = this.m_bodyA.GetWorldPoint(this.m_localAnchor1);
        var sX = this.m_ground.m_xf.position.x + this.m_groundAnchor1.x;
        var sY = this.m_ground.m_xf.position.y + this.m_groundAnchor1.y;
        var dX = p.x - sX;
        var dY = p.y - sY;
        return Math.sqrt(dX * dX + dY * dY);
      };
      b2PulleyJoint.prototype.GetLength2 = function() {
        var p = this.m_bodyB.GetWorldPoint(this.m_localAnchor2);
        var sX = this.m_ground.m_xf.position.x + this.m_groundAnchor2.x;
        var sY = this.m_ground.m_xf.position.y + this.m_groundAnchor2.y;
        var dX = p.x - sX;
        var dY = p.y - sY;
        return Math.sqrt(dX * dX + dY * dY);
      };
      b2PulleyJoint.prototype.GetRatio = function() {
        return this.m_ratio;
      };
      b2PulleyJoint.prototype.b2PulleyJoint = function(def) {
        this.__super.b2Joint.call(this, def);
        var tMat;
        var tX = 0;
        var tY = 0;
        this.m_ground = this.m_bodyA.m_world.m_groundBody;
        this.m_groundAnchor1.x = def.groundAnchorA.x - this.m_ground.m_xf.position.x;
        this.m_groundAnchor1.y = def.groundAnchorA.y - this.m_ground.m_xf.position.y;
        this.m_groundAnchor2.x = def.groundAnchorB.x - this.m_ground.m_xf.position.x;
        this.m_groundAnchor2.y = def.groundAnchorB.y - this.m_ground.m_xf.position.y;
        this.m_localAnchor1.SetV(def.localAnchorA);
        this.m_localAnchor2.SetV(def.localAnchorB);
        this.m_ratio = def.ratio;
        this.m_constant = def.lengthA + this.m_ratio * def.lengthB;
        this.m_maxLength1 = b2Math.Min(def.maxLengthA, this.m_constant - this.m_ratio * b2PulleyJoint.b2_minPulleyLength);
        this.m_maxLength2 = b2Math.Min(def.maxLengthB, (this.m_constant - b2PulleyJoint.b2_minPulleyLength) / this.m_ratio);
        this.m_impulse = 0;
        this.m_limitImpulse1 = 0;
        this.m_limitImpulse2 = 0;
      };
      b2PulleyJoint.prototype.InitVelocityConstraints = function(step) {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var tMat;
        tMat = bA.m_xf.R;
        var r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
        var r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
        var tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
        r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
        r1X = tX;
        tMat = bB.m_xf.R;
        var r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
        var r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
        r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
        r2X = tX;
        var p1X = bA.m_sweep.c.x + r1X;
        var p1Y = bA.m_sweep.c.y + r1Y;
        var p2X = bB.m_sweep.c.x + r2X;
        var p2Y = bB.m_sweep.c.y + r2Y;
        var s1X = this.m_ground.m_xf.position.x + this.m_groundAnchor1.x;
        var s1Y = this.m_ground.m_xf.position.y + this.m_groundAnchor1.y;
        var s2X = this.m_ground.m_xf.position.x + this.m_groundAnchor2.x;
        var s2Y = this.m_ground.m_xf.position.y + this.m_groundAnchor2.y;
        this.m_u1.Set(p1X - s1X, p1Y - s1Y);
        this.m_u2.Set(p2X - s2X, p2Y - s2Y);
        var length1 = this.m_u1.Length();
        var length2 = this.m_u2.Length();
        if (length1 > b2Settings.b2_linearSlop) {
          this.m_u1.Multiply(1 / length1);
        } else {
          this.m_u1.SetZero();
        }
        if (length2 > b2Settings.b2_linearSlop) {
          this.m_u2.Multiply(1 / length2);
        } else {
          this.m_u2.SetZero();
        }
        var C = this.m_constant - length1 - this.m_ratio * length2;
        if (C > 0) {
          this.m_state = b2Joint.e_inactiveLimit;
          this.m_impulse = 0;
        } else {
          this.m_state = b2Joint.e_atUpperLimit;
        }
        if (length1 < this.m_maxLength1) {
          this.m_limitState1 = b2Joint.e_inactiveLimit;
          this.m_limitImpulse1 = 0;
        } else {
          this.m_limitState1 = b2Joint.e_atUpperLimit;
        }
        if (length2 < this.m_maxLength2) {
          this.m_limitState2 = b2Joint.e_inactiveLimit;
          this.m_limitImpulse2 = 0;
        } else {
          this.m_limitState2 = b2Joint.e_atUpperLimit;
        }
        var cr1u1 = r1X * this.m_u1.y - r1Y * this.m_u1.x;
        var cr2u2 = r2X * this.m_u2.y - r2Y * this.m_u2.x;
        this.m_limitMass1 = bA.m_invMass + bA.m_invI * cr1u1 * cr1u1;
        this.m_limitMass2 = bB.m_invMass + bB.m_invI * cr2u2 * cr2u2;
        this.m_pulleyMass = this.m_limitMass1 + this.m_ratio * this.m_ratio * this.m_limitMass2;
        this.m_limitMass1 = 1 / this.m_limitMass1;
        this.m_limitMass2 = 1 / this.m_limitMass2;
        this.m_pulleyMass = 1 / this.m_pulleyMass;
        if (step.warmStarting) {
          this.m_impulse *= step.dtRatio;
          this.m_limitImpulse1 *= step.dtRatio;
          this.m_limitImpulse2 *= step.dtRatio;
          var P1X = (-this.m_impulse - this.m_limitImpulse1) * this.m_u1.x;
          var P1Y = (-this.m_impulse - this.m_limitImpulse1) * this.m_u1.y;
          var P2X = (-this.m_ratio * this.m_impulse - this.m_limitImpulse2) * this.m_u2.x;
          var P2Y = (-this.m_ratio * this.m_impulse - this.m_limitImpulse2) * this.m_u2.y;
          bA.m_linearVelocity.x += bA.m_invMass * P1X;
          bA.m_linearVelocity.y += bA.m_invMass * P1Y;
          bA.m_angularVelocity += bA.m_invI * (r1X * P1Y - r1Y * P1X);
          bB.m_linearVelocity.x += bB.m_invMass * P2X;
          bB.m_linearVelocity.y += bB.m_invMass * P2Y;
          bB.m_angularVelocity += bB.m_invI * (r2X * P2Y - r2Y * P2X);
        } else {
          this.m_impulse = 0;
          this.m_limitImpulse1 = 0;
          this.m_limitImpulse2 = 0;
        }
      };
      b2PulleyJoint.prototype.SolveVelocityConstraints = function(step) {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var tMat;
        tMat = bA.m_xf.R;
        var r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
        var r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
        var tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
        r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
        r1X = tX;
        tMat = bB.m_xf.R;
        var r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
        var r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
        r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
        r2X = tX;
        var v1X = 0;
        var v1Y = 0;
        var v2X = 0;
        var v2Y = 0;
        var P1X = 0;
        var P1Y = 0;
        var P2X = 0;
        var P2Y = 0;
        var Cdot = 0;
        var impulse = 0;
        var oldImpulse = 0;
        if (this.m_state == b2Joint.e_atUpperLimit) {
          v1X = bA.m_linearVelocity.x + -bA.m_angularVelocity * r1Y;
          v1Y = bA.m_linearVelocity.y + bA.m_angularVelocity * r1X;
          v2X = bB.m_linearVelocity.x + -bB.m_angularVelocity * r2Y;
          v2Y = bB.m_linearVelocity.y + bB.m_angularVelocity * r2X;
          Cdot = -(this.m_u1.x * v1X + this.m_u1.y * v1Y) - this.m_ratio * (this.m_u2.x * v2X + this.m_u2.y * v2Y);
          impulse = this.m_pulleyMass * -Cdot;
          oldImpulse = this.m_impulse;
          this.m_impulse = b2Math.Max(0, this.m_impulse + impulse);
          impulse = this.m_impulse - oldImpulse;
          P1X = -impulse * this.m_u1.x;
          P1Y = -impulse * this.m_u1.y;
          P2X = -this.m_ratio * impulse * this.m_u2.x;
          P2Y = -this.m_ratio * impulse * this.m_u2.y;
          bA.m_linearVelocity.x += bA.m_invMass * P1X;
          bA.m_linearVelocity.y += bA.m_invMass * P1Y;
          bA.m_angularVelocity += bA.m_invI * (r1X * P1Y - r1Y * P1X);
          bB.m_linearVelocity.x += bB.m_invMass * P2X;
          bB.m_linearVelocity.y += bB.m_invMass * P2Y;
          bB.m_angularVelocity += bB.m_invI * (r2X * P2Y - r2Y * P2X);
        }
        if (this.m_limitState1 == b2Joint.e_atUpperLimit) {
          v1X = bA.m_linearVelocity.x + -bA.m_angularVelocity * r1Y;
          v1Y = bA.m_linearVelocity.y + bA.m_angularVelocity * r1X;
          Cdot = -(this.m_u1.x * v1X + this.m_u1.y * v1Y);
          impulse = -this.m_limitMass1 * Cdot;
          oldImpulse = this.m_limitImpulse1;
          this.m_limitImpulse1 = b2Math.Max(0, this.m_limitImpulse1 + impulse);
          impulse = this.m_limitImpulse1 - oldImpulse;
          P1X = -impulse * this.m_u1.x;
          P1Y = -impulse * this.m_u1.y;
          bA.m_linearVelocity.x += bA.m_invMass * P1X;
          bA.m_linearVelocity.y += bA.m_invMass * P1Y;
          bA.m_angularVelocity += bA.m_invI * (r1X * P1Y - r1Y * P1X);
        }
        if (this.m_limitState2 == b2Joint.e_atUpperLimit) {
          v2X = bB.m_linearVelocity.x + -bB.m_angularVelocity * r2Y;
          v2Y = bB.m_linearVelocity.y + bB.m_angularVelocity * r2X;
          Cdot = -(this.m_u2.x * v2X + this.m_u2.y * v2Y);
          impulse = -this.m_limitMass2 * Cdot;
          oldImpulse = this.m_limitImpulse2;
          this.m_limitImpulse2 = b2Math.Max(0, this.m_limitImpulse2 + impulse);
          impulse = this.m_limitImpulse2 - oldImpulse;
          P2X = -impulse * this.m_u2.x;
          P2Y = -impulse * this.m_u2.y;
          bB.m_linearVelocity.x += bB.m_invMass * P2X;
          bB.m_linearVelocity.y += bB.m_invMass * P2Y;
          bB.m_angularVelocity += bB.m_invI * (r2X * P2Y - r2Y * P2X);
        }
      };
      b2PulleyJoint.prototype.SolvePositionConstraints = function(baumgarte) {
        if (baumgarte === void 0) baumgarte = 0;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var tMat;
        var s1X = this.m_ground.m_xf.position.x + this.m_groundAnchor1.x;
        var s1Y = this.m_ground.m_xf.position.y + this.m_groundAnchor1.y;
        var s2X = this.m_ground.m_xf.position.x + this.m_groundAnchor2.x;
        var s2Y = this.m_ground.m_xf.position.y + this.m_groundAnchor2.y;
        var r1X = 0;
        var r1Y = 0;
        var r2X = 0;
        var r2Y = 0;
        var p1X = 0;
        var p1Y = 0;
        var p2X = 0;
        var p2Y = 0;
        var length1 = 0;
        var length2 = 0;
        var C = 0;
        var impulse = 0;
        var oldImpulse = 0;
        var oldLimitPositionImpulse = 0;
        var tX = 0;
        var linearError = 0;
        if (this.m_state == b2Joint.e_atUpperLimit) {
          tMat = bA.m_xf.R;
          r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
          r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
          tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
          r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
          r1X = tX;
          tMat = bB.m_xf.R;
          r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
          r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
          tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
          r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
          r2X = tX;
          p1X = bA.m_sweep.c.x + r1X;
          p1Y = bA.m_sweep.c.y + r1Y;
          p2X = bB.m_sweep.c.x + r2X;
          p2Y = bB.m_sweep.c.y + r2Y;
          this.m_u1.Set(p1X - s1X, p1Y - s1Y);
          this.m_u2.Set(p2X - s2X, p2Y - s2Y);
          length1 = this.m_u1.Length();
          length2 = this.m_u2.Length();
          if (length1 > b2Settings.b2_linearSlop) {
            this.m_u1.Multiply(1 / length1);
          } else {
            this.m_u1.SetZero();
          }
          if (length2 > b2Settings.b2_linearSlop) {
            this.m_u2.Multiply(1 / length2);
          } else {
            this.m_u2.SetZero();
          }
          C = this.m_constant - length1 - this.m_ratio * length2;
          linearError = b2Math.Max(linearError, -C);
          C = b2Math.Clamp(C + b2Settings.b2_linearSlop, -b2Settings.b2_maxLinearCorrection, 0);
          impulse = -this.m_pulleyMass * C;
          p1X = -impulse * this.m_u1.x;
          p1Y = -impulse * this.m_u1.y;
          p2X = -this.m_ratio * impulse * this.m_u2.x;
          p2Y = -this.m_ratio * impulse * this.m_u2.y;
          bA.m_sweep.c.x += bA.m_invMass * p1X;
          bA.m_sweep.c.y += bA.m_invMass * p1Y;
          bA.m_sweep.a += bA.m_invI * (r1X * p1Y - r1Y * p1X);
          bB.m_sweep.c.x += bB.m_invMass * p2X;
          bB.m_sweep.c.y += bB.m_invMass * p2Y;
          bB.m_sweep.a += bB.m_invI * (r2X * p2Y - r2Y * p2X);
          bA.SynchronizeTransform();
          bB.SynchronizeTransform();
        }
        if (this.m_limitState1 == b2Joint.e_atUpperLimit) {
          tMat = bA.m_xf.R;
          r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
          r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
          tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
          r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
          r1X = tX;
          p1X = bA.m_sweep.c.x + r1X;
          p1Y = bA.m_sweep.c.y + r1Y;
          this.m_u1.Set(p1X - s1X, p1Y - s1Y);
          length1 = this.m_u1.Length();
          if (length1 > b2Settings.b2_linearSlop) {
            this.m_u1.x *= 1 / length1;
            this.m_u1.y *= 1 / length1;
          } else {
            this.m_u1.SetZero();
          }
          C = this.m_maxLength1 - length1;
          linearError = b2Math.Max(linearError, -C);
          C = b2Math.Clamp(C + b2Settings.b2_linearSlop, -b2Settings.b2_maxLinearCorrection, 0);
          impulse = -this.m_limitMass1 * C;
          p1X = -impulse * this.m_u1.x;
          p1Y = -impulse * this.m_u1.y;
          bA.m_sweep.c.x += bA.m_invMass * p1X;
          bA.m_sweep.c.y += bA.m_invMass * p1Y;
          bA.m_sweep.a += bA.m_invI * (r1X * p1Y - r1Y * p1X);
          bA.SynchronizeTransform();
        }
        if (this.m_limitState2 == b2Joint.e_atUpperLimit) {
          tMat = bB.m_xf.R;
          r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
          r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
          tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
          r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
          r2X = tX;
          p2X = bB.m_sweep.c.x + r2X;
          p2Y = bB.m_sweep.c.y + r2Y;
          this.m_u2.Set(p2X - s2X, p2Y - s2Y);
          length2 = this.m_u2.Length();
          if (length2 > b2Settings.b2_linearSlop) {
            this.m_u2.x *= 1 / length2;
            this.m_u2.y *= 1 / length2;
          } else {
            this.m_u2.SetZero();
          }
          C = this.m_maxLength2 - length2;
          linearError = b2Math.Max(linearError, -C);
          C = b2Math.Clamp(C + b2Settings.b2_linearSlop, -b2Settings.b2_maxLinearCorrection, 0);
          impulse = -this.m_limitMass2 * C;
          p2X = -impulse * this.m_u2.x;
          p2Y = -impulse * this.m_u2.y;
          bB.m_sweep.c.x += bB.m_invMass * p2X;
          bB.m_sweep.c.y += bB.m_invMass * p2Y;
          bB.m_sweep.a += bB.m_invI * (r2X * p2Y - r2Y * p2X);
          bB.SynchronizeTransform();
        }
        return linearError < b2Settings.b2_linearSlop;
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.Joints.b2PulleyJoint.b2_minPulleyLength = 2;
      });
      Box2D.inherit(b2PulleyJointDef, Box2D.Dynamics.Joints.b2JointDef);
      b2PulleyJointDef.prototype.__super = Box2D.Dynamics.Joints.b2JointDef.prototype;
      b2PulleyJointDef.b2PulleyJointDef = function() {
        Box2D.Dynamics.Joints.b2JointDef.b2JointDef.apply(this, arguments);
        this.groundAnchorA = new b2Vec2();
        this.groundAnchorB = new b2Vec2();
        this.localAnchorA = new b2Vec2();
        this.localAnchorB = new b2Vec2();
      };
      b2PulleyJointDef.prototype.b2PulleyJointDef = function() {
        this.__super.b2JointDef.call(this);
        this.type = b2Joint.e_pulleyJoint;
        this.groundAnchorA.Set(-1, 1);
        this.groundAnchorB.Set(1, 1);
        this.localAnchorA.Set(-1, 0);
        this.localAnchorB.Set(1, 0);
        this.lengthA = 0;
        this.maxLengthA = 0;
        this.lengthB = 0;
        this.maxLengthB = 0;
        this.ratio = 1;
        this.collideConnected = true;
      };
      b2PulleyJointDef.prototype.Initialize = function(bA, bB, gaA, gaB, anchorA, anchorB, r) {
        if (r === void 0) r = 0;
        this.bodyA = bA;
        this.bodyB = bB;
        this.groundAnchorA.SetV(gaA);
        this.groundAnchorB.SetV(gaB);
        this.localAnchorA = this.bodyA.GetLocalPoint(anchorA);
        this.localAnchorB = this.bodyB.GetLocalPoint(anchorB);
        var d1X = anchorA.x - gaA.x;
        var d1Y = anchorA.y - gaA.y;
        this.lengthA = Math.sqrt(d1X * d1X + d1Y * d1Y);
        var d2X = anchorB.x - gaB.x;
        var d2Y = anchorB.y - gaB.y;
        this.lengthB = Math.sqrt(d2X * d2X + d2Y * d2Y);
        this.ratio = r;
        var C = this.lengthA + this.ratio * this.lengthB;
        this.maxLengthA = C - this.ratio * b2PulleyJoint.b2_minPulleyLength;
        this.maxLengthB = (C - b2PulleyJoint.b2_minPulleyLength) / this.ratio;
      };
      Box2D.inherit(b2RevoluteJoint, Box2D.Dynamics.Joints.b2Joint);
      b2RevoluteJoint.prototype.__super = Box2D.Dynamics.Joints.b2Joint.prototype;
      b2RevoluteJoint.b2RevoluteJoint = function() {
        Box2D.Dynamics.Joints.b2Joint.b2Joint.apply(this, arguments);
        this.K = new b2Mat22();
        this.K1 = new b2Mat22();
        this.K2 = new b2Mat22();
        this.K3 = new b2Mat22();
        this.impulse3 = new b2Vec3();
        this.impulse2 = new b2Vec2();
        this.reduced = new b2Vec2();
        this.m_localAnchor1 = new b2Vec2();
        this.m_localAnchor2 = new b2Vec2();
        this.m_impulse = new b2Vec3();
        this.m_mass = new b2Mat33();
      };
      b2RevoluteJoint.prototype.GetAnchorA = function() {
        return this.m_bodyA.GetWorldPoint(this.m_localAnchor1);
      };
      b2RevoluteJoint.prototype.GetAnchorB = function() {
        return this.m_bodyB.GetWorldPoint(this.m_localAnchor2);
      };
      b2RevoluteJoint.prototype.GetReactionForce = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return new b2Vec2(inv_dt * this.m_impulse.x, inv_dt * this.m_impulse.y);
      };
      b2RevoluteJoint.prototype.GetReactionTorque = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return inv_dt * this.m_impulse.z;
      };
      b2RevoluteJoint.prototype.GetJointAngle = function() {
        return this.m_bodyB.m_sweep.a - this.m_bodyA.m_sweep.a - this.m_referenceAngle;
      };
      b2RevoluteJoint.prototype.GetJointAngleInverse = function() {
        return this.m_bodyA.m_sweep.a - this.m_bodyB.m_sweep.a - this.m_referenceAngle;
      };
      b2RevoluteJoint.prototype.GetJointSpeed = function() {
        return this.m_bodyB.m_angularVelocity - this.m_bodyA.m_angularVelocity;
      };
      b2RevoluteJoint.prototype.IsLimitEnabled = function() {
        return this.m_enableLimit;
      };
      b2RevoluteJoint.prototype.EnableLimit = function(flag) {
        this.m_enableLimit = flag;
      };
      b2RevoluteJoint.prototype.GetLowerLimit = function() {
        return this.m_lowerAngle;
      };
      b2RevoluteJoint.prototype.GetUpperLimit = function() {
        return this.m_upperAngle;
      };
      b2RevoluteJoint.prototype.SetLimits = function(lower, upper) {
        if (lower === void 0) lower = 0;
        if (upper === void 0) upper = 0;
        this.m_lowerAngle = lower;
        this.m_upperAngle = upper;
      };
      b2RevoluteJoint.prototype.IsMotorEnabled = function() {
        this.m_bodyA.SetAwake(true);
        this.m_bodyB.SetAwake(true);
        return this.m_enableMotor;
      };
      b2RevoluteJoint.prototype.EnableMotor = function(flag) {
        this.m_enableMotor = flag;
      };
      b2RevoluteJoint.prototype.SetMotorSpeed = function(speed) {
        if (speed === void 0) speed = 0;
        this.m_bodyA.SetAwake(true);
        this.m_bodyB.SetAwake(true);
        this.m_motorSpeed = speed;
      };
      b2RevoluteJoint.prototype.GetMotorSpeed = function() {
        return this.m_motorSpeed;
      };
      b2RevoluteJoint.prototype.SetMaxMotorTorque = function(torque) {
        if (torque === void 0) torque = 0;
        this.m_maxMotorTorque = torque;
      };
      b2RevoluteJoint.prototype.GetMotorTorque = function() {
        return this.m_maxMotorTorque;
      };
      b2RevoluteJoint.prototype.b2RevoluteJoint = function(def) {
        this.__super.b2Joint.call(this, def);
        this.m_localAnchor1.SetV(def.localAnchorA);
        this.m_localAnchor2.SetV(def.localAnchorB);
        this.m_referenceAngle = def.referenceAngle;
        this.m_impulse.SetZero();
        this.m_motorImpulse = 0;
        this.m_lowerAngle = def.lowerAngle;
        this.m_upperAngle = def.upperAngle;
        this.m_maxMotorTorque = def.maxMotorTorque;
        this.m_motorSpeed = def.motorSpeed;
        this.m_enableLimit = def.enableLimit;
        this.m_enableMotor = def.enableMotor;
        this.m_limitState = b2Joint.e_inactiveLimit;
      };
      b2RevoluteJoint.prototype.InitVelocityConstraints = function(step) {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var tMat;
        var tX = 0;
        if (this.m_enableMotor || this.m_enableLimit) {
        }
        tMat = bA.m_xf.R;
        var r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
        var r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
        tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
        r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
        r1X = tX;
        tMat = bB.m_xf.R;
        var r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
        var r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
        r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
        r2X = tX;
        var m1 = bA.m_invMass;
        var m2 = bB.m_invMass;
        var i1 = bA.m_invI;
        var i2 = bB.m_invI;
        this.m_mass.col1.x = m1 + m2 + r1Y * r1Y * i1 + r2Y * r2Y * i2;
        this.m_mass.col2.x = -r1Y * r1X * i1 - r2Y * r2X * i2;
        this.m_mass.col3.x = -r1Y * i1 - r2Y * i2;
        this.m_mass.col1.y = this.m_mass.col2.x;
        this.m_mass.col2.y = m1 + m2 + r1X * r1X * i1 + r2X * r2X * i2;
        this.m_mass.col3.y = r1X * i1 + r2X * i2;
        this.m_mass.col1.z = this.m_mass.col3.x;
        this.m_mass.col2.z = this.m_mass.col3.y;
        this.m_mass.col3.z = i1 + i2;
        this.m_motorMass = 1 / (i1 + i2);
        if (this.m_enableMotor == false) {
          this.m_motorImpulse = 0;
        }
        if (this.m_enableLimit) {
          var jointAngle = bB.m_sweep.a - bA.m_sweep.a - this.m_referenceAngle;
          if (b2Math.Abs(this.m_upperAngle - this.m_lowerAngle) < 2 * b2Settings.b2_angularSlop) {
            this.m_limitState = b2Joint.e_equalLimits;
          } else if (jointAngle <= this.m_lowerAngle) {
            if (this.m_limitState != b2Joint.e_atLowerLimit) {
              this.m_impulse.z = 0;
            }
            this.m_limitState = b2Joint.e_atLowerLimit;
          } else if (jointAngle >= this.m_upperAngle) {
            if (this.m_limitState != b2Joint.e_atUpperLimit) {
              this.m_impulse.z = 0;
            }
            this.m_limitState = b2Joint.e_atUpperLimit;
          } else {
            this.m_limitState = b2Joint.e_inactiveLimit;
            this.m_impulse.z = 0;
          }
        } else {
          this.m_limitState = b2Joint.e_inactiveLimit;
        }
        if (step.warmStarting) {
          this.m_impulse.x *= step.dtRatio;
          this.m_impulse.y *= step.dtRatio;
          this.m_motorImpulse *= step.dtRatio;
          var PX = this.m_impulse.x;
          var PY = this.m_impulse.y;
          bA.m_linearVelocity.x -= m1 * PX;
          bA.m_linearVelocity.y -= m1 * PY;
          bA.m_angularVelocity -= i1 * (r1X * PY - r1Y * PX + this.m_motorImpulse + this.m_impulse.z);
          bB.m_linearVelocity.x += m2 * PX;
          bB.m_linearVelocity.y += m2 * PY;
          bB.m_angularVelocity += i2 * (r2X * PY - r2Y * PX + this.m_motorImpulse + this.m_impulse.z);
        } else {
          this.m_impulse.SetZero();
          this.m_motorImpulse = 0;
        }
      };
      b2RevoluteJoint.prototype.SolveVelocityConstraints = function(step) {
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var tMat;
        var tX = 0;
        var newImpulse = 0;
        var r1X = 0;
        var r1Y = 0;
        var r2X = 0;
        var r2Y = 0;
        var v1 = bA.m_linearVelocity;
        var w1 = bA.m_angularVelocity;
        var v2 = bB.m_linearVelocity;
        var w2 = bB.m_angularVelocity;
        var m1 = bA.m_invMass;
        var m2 = bB.m_invMass;
        var i1 = bA.m_invI;
        var i2 = bB.m_invI;
        if (this.m_enableMotor && this.m_limitState != b2Joint.e_equalLimits) {
          var Cdot = w2 - w1 - this.m_motorSpeed;
          var impulse = this.m_motorMass * -Cdot;
          var oldImpulse = this.m_motorImpulse;
          var maxImpulse = step.dt * this.m_maxMotorTorque;
          this.m_motorImpulse = b2Math.Clamp(this.m_motorImpulse + impulse, -maxImpulse, maxImpulse);
          impulse = this.m_motorImpulse - oldImpulse;
          w1 -= i1 * impulse;
          w2 += i2 * impulse;
        }
        if (this.m_enableLimit && this.m_limitState != b2Joint.e_inactiveLimit) {
          tMat = bA.m_xf.R;
          r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
          r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
          tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
          r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
          r1X = tX;
          tMat = bB.m_xf.R;
          r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
          r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
          tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
          r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
          r2X = tX;
          var Cdot1X = v2.x + -w2 * r2Y - v1.x - -w1 * r1Y;
          var Cdot1Y = v2.y + w2 * r2X - v1.y - w1 * r1X;
          var Cdot2 = w2 - w1;
          this.m_mass.Solve33(this.impulse3, -Cdot1X, -Cdot1Y, -Cdot2);
          if (this.m_limitState == b2Joint.e_equalLimits) {
            this.m_impulse.Add(this.impulse3);
          } else if (this.m_limitState == b2Joint.e_atLowerLimit) {
            newImpulse = this.m_impulse.z + this.impulse3.z;
            if (newImpulse < 0) {
              this.m_mass.Solve22(this.reduced, -Cdot1X, -Cdot1Y);
              this.impulse3.x = this.reduced.x;
              this.impulse3.y = this.reduced.y;
              this.impulse3.z = -this.m_impulse.z;
              this.m_impulse.x += this.reduced.x;
              this.m_impulse.y += this.reduced.y;
              this.m_impulse.z = 0;
            }
          } else if (this.m_limitState == b2Joint.e_atUpperLimit) {
            newImpulse = this.m_impulse.z + this.impulse3.z;
            if (newImpulse > 0) {
              this.m_mass.Solve22(this.reduced, -Cdot1X, -Cdot1Y);
              this.impulse3.x = this.reduced.x;
              this.impulse3.y = this.reduced.y;
              this.impulse3.z = -this.m_impulse.z;
              this.m_impulse.x += this.reduced.x;
              this.m_impulse.y += this.reduced.y;
              this.m_impulse.z = 0;
            }
          }
          v1.x -= m1 * this.impulse3.x;
          v1.y -= m1 * this.impulse3.y;
          w1 -= i1 * (r1X * this.impulse3.y - r1Y * this.impulse3.x + this.impulse3.z);
          v2.x += m2 * this.impulse3.x;
          v2.y += m2 * this.impulse3.y;
          w2 += i2 * (r2X * this.impulse3.y - r2Y * this.impulse3.x + this.impulse3.z);
        } else {
          tMat = bA.m_xf.R;
          r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
          r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
          tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
          r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
          r1X = tX;
          tMat = bB.m_xf.R;
          r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
          r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
          tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
          r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
          r2X = tX;
          var CdotX = v2.x + -w2 * r2Y - v1.x - -w1 * r1Y;
          var CdotY = v2.y + w2 * r2X - v1.y - w1 * r1X;
          this.m_mass.Solve22(this.impulse2, -CdotX, -CdotY);
          this.m_impulse.x += this.impulse2.x;
          this.m_impulse.y += this.impulse2.y;
          v1.x -= m1 * this.impulse2.x;
          v1.y -= m1 * this.impulse2.y;
          w1 -= i1 * (r1X * this.impulse2.y - r1Y * this.impulse2.x);
          v2.x += m2 * this.impulse2.x;
          v2.y += m2 * this.impulse2.y;
          w2 += i2 * (r2X * this.impulse2.y - r2Y * this.impulse2.x);
        }
        bA.m_linearVelocity.SetV(v1);
        bA.m_angularVelocity = w1;
        bB.m_linearVelocity.SetV(v2);
        bB.m_angularVelocity = w2;
      };
      b2RevoluteJoint.prototype.SolvePositionConstraints = function(baumgarte) {
        if (baumgarte === void 0) baumgarte = 0;
        var oldLimitImpulse = 0;
        var C = 0;
        var tMat;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var angularError = 0;
        var positionError = 0;
        var tX = 0;
        var impulseX = 0;
        var impulseY = 0;
        if (this.m_enableLimit && this.m_limitState != b2Joint.e_inactiveLimit) {
          var angle = bB.m_sweep.a - bA.m_sweep.a - this.m_referenceAngle;
          var limitImpulse = 0;
          if (this.m_limitState == b2Joint.e_equalLimits) {
            C = b2Math.Clamp(angle - this.m_lowerAngle, -b2Settings.b2_maxAngularCorrection, b2Settings.b2_maxAngularCorrection);
            limitImpulse = -this.m_motorMass * C;
            angularError = b2Math.Abs(C);
          } else if (this.m_limitState == b2Joint.e_atLowerLimit) {
            C = angle - this.m_lowerAngle;
            angularError = -C;
            C = b2Math.Clamp(C + b2Settings.b2_angularSlop, -b2Settings.b2_maxAngularCorrection, 0);
            limitImpulse = -this.m_motorMass * C;
          } else if (this.m_limitState == b2Joint.e_atUpperLimit) {
            C = angle - this.m_upperAngle;
            angularError = C;
            C = b2Math.Clamp(C - b2Settings.b2_angularSlop, 0, b2Settings.b2_maxAngularCorrection);
            limitImpulse = -this.m_motorMass * C;
          }
          bA.m_sweep.a -= bA.m_invI * limitImpulse;
          bB.m_sweep.a += bB.m_invI * limitImpulse;
          bA.SynchronizeTransform();
          bB.SynchronizeTransform();
        }
        {
          tMat = bA.m_xf.R;
          var r1X = this.m_localAnchor1.x - bA.m_sweep.localCenter.x;
          var r1Y = this.m_localAnchor1.y - bA.m_sweep.localCenter.y;
          tX = tMat.col1.x * r1X + tMat.col2.x * r1Y;
          r1Y = tMat.col1.y * r1X + tMat.col2.y * r1Y;
          r1X = tX;
          tMat = bB.m_xf.R;
          var r2X = this.m_localAnchor2.x - bB.m_sweep.localCenter.x;
          var r2Y = this.m_localAnchor2.y - bB.m_sweep.localCenter.y;
          tX = tMat.col1.x * r2X + tMat.col2.x * r2Y;
          r2Y = tMat.col1.y * r2X + tMat.col2.y * r2Y;
          r2X = tX;
          var CX = bB.m_sweep.c.x + r2X - bA.m_sweep.c.x - r1X;
          var CY = bB.m_sweep.c.y + r2Y - bA.m_sweep.c.y - r1Y;
          var CLengthSquared = CX * CX + CY * CY;
          var CLength = Math.sqrt(CLengthSquared);
          positionError = CLength;
          var invMass1 = bA.m_invMass;
          var invMass2 = bB.m_invMass;
          var invI1 = bA.m_invI;
          var invI2 = bB.m_invI;
          var k_allowedStretch = 10 * b2Settings.b2_linearSlop;
          if (CLengthSquared > k_allowedStretch * k_allowedStretch) {
            var uX = CX / CLength;
            var uY = CY / CLength;
            var k = invMass1 + invMass2;
            var m = 1 / k;
            impulseX = m * -CX;
            impulseY = m * -CY;
            var k_beta = 0.5;
            bA.m_sweep.c.x -= k_beta * invMass1 * impulseX;
            bA.m_sweep.c.y -= k_beta * invMass1 * impulseY;
            bB.m_sweep.c.x += k_beta * invMass2 * impulseX;
            bB.m_sweep.c.y += k_beta * invMass2 * impulseY;
            CX = bB.m_sweep.c.x + r2X - bA.m_sweep.c.x - r1X;
            CY = bB.m_sweep.c.y + r2Y - bA.m_sweep.c.y - r1Y;
          }
          this.K1.col1.x = invMass1 + invMass2;
          this.K1.col2.x = 0;
          this.K1.col1.y = 0;
          this.K1.col2.y = invMass1 + invMass2;
          this.K2.col1.x = invI1 * r1Y * r1Y;
          this.K2.col2.x = -invI1 * r1X * r1Y;
          this.K2.col1.y = -invI1 * r1X * r1Y;
          this.K2.col2.y = invI1 * r1X * r1X;
          this.K3.col1.x = invI2 * r2Y * r2Y;
          this.K3.col2.x = -invI2 * r2X * r2Y;
          this.K3.col1.y = -invI2 * r2X * r2Y;
          this.K3.col2.y = invI2 * r2X * r2X;
          this.K.SetM(this.K1);
          this.K.AddM(this.K2);
          this.K.AddM(this.K3);
          this.K.Solve(b2RevoluteJoint.tImpulse, -CX, -CY);
          impulseX = b2RevoluteJoint.tImpulse.x;
          impulseY = b2RevoluteJoint.tImpulse.y;
          bA.m_sweep.c.x -= bA.m_invMass * impulseX;
          bA.m_sweep.c.y -= bA.m_invMass * impulseY;
          bA.m_sweep.a -= bA.m_invI * (r1X * impulseY - r1Y * impulseX);
          bB.m_sweep.c.x += bB.m_invMass * impulseX;
          bB.m_sweep.c.y += bB.m_invMass * impulseY;
          bB.m_sweep.a += bB.m_invI * (r2X * impulseY - r2Y * impulseX);
          bA.SynchronizeTransform();
          bB.SynchronizeTransform();
        }
        return positionError <= b2Settings.b2_linearSlop && angularError <= b2Settings.b2_angularSlop;
      };
      Box2D.postDefs.push(function() {
        Box2D.Dynamics.Joints.b2RevoluteJoint.tImpulse = new b2Vec2();
      });
      Box2D.inherit(b2RevoluteJointDef, Box2D.Dynamics.Joints.b2JointDef);
      b2RevoluteJointDef.prototype.__super = Box2D.Dynamics.Joints.b2JointDef.prototype;
      b2RevoluteJointDef.b2RevoluteJointDef = function() {
        Box2D.Dynamics.Joints.b2JointDef.b2JointDef.apply(this, arguments);
        this.localAnchorA = new b2Vec2();
        this.localAnchorB = new b2Vec2();
      };
      b2RevoluteJointDef.prototype.b2RevoluteJointDef = function() {
        this.__super.b2JointDef.call(this);
        this.type = b2Joint.e_revoluteJoint;
        this.localAnchorA.Set(0, 0);
        this.localAnchorB.Set(0, 0);
        this.referenceAngle = 0;
        this.lowerAngle = 0;
        this.upperAngle = 0;
        this.maxMotorTorque = 0;
        this.motorSpeed = 0;
        this.enableLimit = false;
        this.enableMotor = false;
      };
      b2RevoluteJointDef.prototype.Initialize = function(bA, bB, anchor) {
        this.bodyA = bA;
        this.bodyB = bB;
        this.localAnchorA = this.bodyA.GetLocalPoint(anchor);
        this.localAnchorB = this.bodyB.GetLocalPoint(anchor);
        this.referenceAngle = this.bodyB.GetAngle() - this.bodyA.GetAngle();
      };
      Box2D.inherit(b2WeldJoint, Box2D.Dynamics.Joints.b2Joint);
      b2WeldJoint.prototype.__super = Box2D.Dynamics.Joints.b2Joint.prototype;
      b2WeldJoint.b2WeldJoint = function() {
        Box2D.Dynamics.Joints.b2Joint.b2Joint.apply(this, arguments);
        this.m_localAnchorA = new b2Vec2();
        this.m_localAnchorB = new b2Vec2();
        this.m_impulse = new b2Vec3();
        this.m_mass = new b2Mat33();
      };
      b2WeldJoint.prototype.GetAnchorA = function() {
        return this.m_bodyA.GetWorldPoint(this.m_localAnchorA);
      };
      b2WeldJoint.prototype.GetAnchorB = function() {
        return this.m_bodyB.GetWorldPoint(this.m_localAnchorB);
      };
      b2WeldJoint.prototype.GetReactionForce = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return new b2Vec2(inv_dt * this.m_impulse.x, inv_dt * this.m_impulse.y);
      };
      b2WeldJoint.prototype.GetReactionTorque = function(inv_dt) {
        if (inv_dt === void 0) inv_dt = 0;
        return inv_dt * this.m_impulse.z;
      };
      b2WeldJoint.prototype.b2WeldJoint = function(def) {
        this.__super.b2Joint.call(this, def);
        this.m_localAnchorA.SetV(def.localAnchorA);
        this.m_localAnchorB.SetV(def.localAnchorB);
        this.m_referenceAngle = def.referenceAngle;
        this.m_impulse.SetZero();
        this.m_mass = new b2Mat33();
      };
      b2WeldJoint.prototype.InitVelocityConstraints = function(step) {
        var tMat;
        var tX = 0;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        tMat = bA.m_xf.R;
        var rAX = this.m_localAnchorA.x - bA.m_sweep.localCenter.x;
        var rAY = this.m_localAnchorA.y - bA.m_sweep.localCenter.y;
        tX = tMat.col1.x * rAX + tMat.col2.x * rAY;
        rAY = tMat.col1.y * rAX + tMat.col2.y * rAY;
        rAX = tX;
        tMat = bB.m_xf.R;
        var rBX = this.m_localAnchorB.x - bB.m_sweep.localCenter.x;
        var rBY = this.m_localAnchorB.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * rBX + tMat.col2.x * rBY;
        rBY = tMat.col1.y * rBX + tMat.col2.y * rBY;
        rBX = tX;
        var mA = bA.m_invMass;
        var mB = bB.m_invMass;
        var iA = bA.m_invI;
        var iB = bB.m_invI;
        this.m_mass.col1.x = mA + mB + rAY * rAY * iA + rBY * rBY * iB;
        this.m_mass.col2.x = -rAY * rAX * iA - rBY * rBX * iB;
        this.m_mass.col3.x = -rAY * iA - rBY * iB;
        this.m_mass.col1.y = this.m_mass.col2.x;
        this.m_mass.col2.y = mA + mB + rAX * rAX * iA + rBX * rBX * iB;
        this.m_mass.col3.y = rAX * iA + rBX * iB;
        this.m_mass.col1.z = this.m_mass.col3.x;
        this.m_mass.col2.z = this.m_mass.col3.y;
        this.m_mass.col3.z = iA + iB;
        if (step.warmStarting) {
          this.m_impulse.x *= step.dtRatio;
          this.m_impulse.y *= step.dtRatio;
          this.m_impulse.z *= step.dtRatio;
          bA.m_linearVelocity.x -= mA * this.m_impulse.x;
          bA.m_linearVelocity.y -= mA * this.m_impulse.y;
          bA.m_angularVelocity -= iA * (rAX * this.m_impulse.y - rAY * this.m_impulse.x + this.m_impulse.z);
          bB.m_linearVelocity.x += mB * this.m_impulse.x;
          bB.m_linearVelocity.y += mB * this.m_impulse.y;
          bB.m_angularVelocity += iB * (rBX * this.m_impulse.y - rBY * this.m_impulse.x + this.m_impulse.z);
        } else {
          this.m_impulse.SetZero();
        }
      };
      b2WeldJoint.prototype.SolveVelocityConstraints = function(step) {
        var tMat;
        var tX = 0;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        var vA = bA.m_linearVelocity;
        var wA = bA.m_angularVelocity;
        var vB = bB.m_linearVelocity;
        var wB = bB.m_angularVelocity;
        var mA = bA.m_invMass;
        var mB = bB.m_invMass;
        var iA = bA.m_invI;
        var iB = bB.m_invI;
        tMat = bA.m_xf.R;
        var rAX = this.m_localAnchorA.x - bA.m_sweep.localCenter.x;
        var rAY = this.m_localAnchorA.y - bA.m_sweep.localCenter.y;
        tX = tMat.col1.x * rAX + tMat.col2.x * rAY;
        rAY = tMat.col1.y * rAX + tMat.col2.y * rAY;
        rAX = tX;
        tMat = bB.m_xf.R;
        var rBX = this.m_localAnchorB.x - bB.m_sweep.localCenter.x;
        var rBY = this.m_localAnchorB.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * rBX + tMat.col2.x * rBY;
        rBY = tMat.col1.y * rBX + tMat.col2.y * rBY;
        rBX = tX;
        var Cdot1X = vB.x - wB * rBY - vA.x + wA * rAY;
        var Cdot1Y = vB.y + wB * rBX - vA.y - wA * rAX;
        var Cdot2 = wB - wA;
        var impulse = new b2Vec3();
        this.m_mass.Solve33(impulse, -Cdot1X, -Cdot1Y, -Cdot2);
        this.m_impulse.Add(impulse);
        vA.x -= mA * impulse.x;
        vA.y -= mA * impulse.y;
        wA -= iA * (rAX * impulse.y - rAY * impulse.x + impulse.z);
        vB.x += mB * impulse.x;
        vB.y += mB * impulse.y;
        wB += iB * (rBX * impulse.y - rBY * impulse.x + impulse.z);
        bA.m_angularVelocity = wA;
        bB.m_angularVelocity = wB;
      };
      b2WeldJoint.prototype.SolvePositionConstraints = function(baumgarte) {
        if (baumgarte === void 0) baumgarte = 0;
        var tMat;
        var tX = 0;
        var bA = this.m_bodyA;
        var bB = this.m_bodyB;
        tMat = bA.m_xf.R;
        var rAX = this.m_localAnchorA.x - bA.m_sweep.localCenter.x;
        var rAY = this.m_localAnchorA.y - bA.m_sweep.localCenter.y;
        tX = tMat.col1.x * rAX + tMat.col2.x * rAY;
        rAY = tMat.col1.y * rAX + tMat.col2.y * rAY;
        rAX = tX;
        tMat = bB.m_xf.R;
        var rBX = this.m_localAnchorB.x - bB.m_sweep.localCenter.x;
        var rBY = this.m_localAnchorB.y - bB.m_sweep.localCenter.y;
        tX = tMat.col1.x * rBX + tMat.col2.x * rBY;
        rBY = tMat.col1.y * rBX + tMat.col2.y * rBY;
        rBX = tX;
        var mA = bA.m_invMass;
        var mB = bB.m_invMass;
        var iA = bA.m_invI;
        var iB = bB.m_invI;
        var C1X = bB.m_sweep.c.x + rBX - bA.m_sweep.c.x - rAX;
        var C1Y = bB.m_sweep.c.y + rBY - bA.m_sweep.c.y - rAY;
        var C2 = bB.m_sweep.a - bA.m_sweep.a - this.m_referenceAngle;
        var k_allowedStretch = 10 * b2Settings.b2_linearSlop;
        var positionError = Math.sqrt(C1X * C1X + C1Y * C1Y);
        var angularError = b2Math.Abs(C2);
        if (positionError > k_allowedStretch) {
          iA *= 1;
          iB *= 1;
        }
        this.m_mass.col1.x = mA + mB + rAY * rAY * iA + rBY * rBY * iB;
        this.m_mass.col2.x = -rAY * rAX * iA - rBY * rBX * iB;
        this.m_mass.col3.x = -rAY * iA - rBY * iB;
        this.m_mass.col1.y = this.m_mass.col2.x;
        this.m_mass.col2.y = mA + mB + rAX * rAX * iA + rBX * rBX * iB;
        this.m_mass.col3.y = rAX * iA + rBX * iB;
        this.m_mass.col1.z = this.m_mass.col3.x;
        this.m_mass.col2.z = this.m_mass.col3.y;
        this.m_mass.col3.z = iA + iB;
        var impulse = new b2Vec3();
        this.m_mass.Solve33(impulse, -C1X, -C1Y, -C2);
        bA.m_sweep.c.x -= mA * impulse.x;
        bA.m_sweep.c.y -= mA * impulse.y;
        bA.m_sweep.a -= iA * (rAX * impulse.y - rAY * impulse.x + impulse.z);
        bB.m_sweep.c.x += mB * impulse.x;
        bB.m_sweep.c.y += mB * impulse.y;
        bB.m_sweep.a += iB * (rBX * impulse.y - rBY * impulse.x + impulse.z);
        bA.SynchronizeTransform();
        bB.SynchronizeTransform();
        return positionError <= b2Settings.b2_linearSlop && angularError <= b2Settings.b2_angularSlop;
      };
      Box2D.inherit(b2WeldJointDef, Box2D.Dynamics.Joints.b2JointDef);
      b2WeldJointDef.prototype.__super = Box2D.Dynamics.Joints.b2JointDef.prototype;
      b2WeldJointDef.b2WeldJointDef = function() {
        Box2D.Dynamics.Joints.b2JointDef.b2JointDef.apply(this, arguments);
        this.localAnchorA = new b2Vec2();
        this.localAnchorB = new b2Vec2();
      };
      b2WeldJointDef.prototype.b2WeldJointDef = function() {
        this.__super.b2JointDef.call(this);
        this.type = b2Joint.e_weldJoint;
        this.referenceAngle = 0;
      };
      b2WeldJointDef.prototype.Initialize = function(bA, bB, anchor) {
        this.bodyA = bA;
        this.bodyB = bB;
        this.localAnchorA.SetV(this.bodyA.GetLocalPoint(anchor));
        this.localAnchorB.SetV(this.bodyB.GetLocalPoint(anchor));
        this.referenceAngle = this.bodyB.GetAngle() - this.bodyA.GetAngle();
      };
    })();
    (function() {
      var b2DebugDraw = Box2D.Dynamics.b2DebugDraw;
      b2DebugDraw.b2DebugDraw = function() {
        this.m_drawScale = 1;
        this.m_lineThickness = 1;
        this.m_alpha = 1;
        this.m_fillAlpha = 1;
        this.m_xformScale = 1;
        var __this = this;
        this.m_sprite = {
          graphics: {
            clear: function() {
              __this.m_ctx.clearRect(0, 0, __this.m_ctx.canvas.width, __this.m_ctx.canvas.height);
            }
          }
        };
      };
      b2DebugDraw.prototype._color = function(color, alpha) {
        return "rgba(" + ((color & 16711680) >> 16) + "," + ((color & 65280) >> 8) + "," + (color & 255) + "," + alpha + ")";
      };
      b2DebugDraw.prototype.b2DebugDraw = function() {
        this.m_drawFlags = 0;
      };
      b2DebugDraw.prototype.SetFlags = function(flags) {
        if (flags === void 0) flags = 0;
        this.m_drawFlags = flags;
      };
      b2DebugDraw.prototype.GetFlags = function() {
        return this.m_drawFlags;
      };
      b2DebugDraw.prototype.AppendFlags = function(flags) {
        if (flags === void 0) flags = 0;
        this.m_drawFlags |= flags;
      };
      b2DebugDraw.prototype.ClearFlags = function(flags) {
        if (flags === void 0) flags = 0;
        this.m_drawFlags &= ~flags;
      };
      b2DebugDraw.prototype.SetSprite = function(sprite) {
        this.m_ctx = sprite;
      };
      b2DebugDraw.prototype.GetSprite = function() {
        return this.m_ctx;
      };
      b2DebugDraw.prototype.SetDrawScale = function(drawScale) {
        if (drawScale === void 0) drawScale = 0;
        this.m_drawScale = drawScale;
      };
      b2DebugDraw.prototype.GetDrawScale = function() {
        return this.m_drawScale;
      };
      b2DebugDraw.prototype.SetLineThickness = function(lineThickness) {
        if (lineThickness === void 0) lineThickness = 0;
        this.m_lineThickness = lineThickness;
        this.m_ctx.strokeWidth = lineThickness;
      };
      b2DebugDraw.prototype.GetLineThickness = function() {
        return this.m_lineThickness;
      };
      b2DebugDraw.prototype.SetAlpha = function(alpha) {
        if (alpha === void 0) alpha = 0;
        this.m_alpha = alpha;
      };
      b2DebugDraw.prototype.GetAlpha = function() {
        return this.m_alpha;
      };
      b2DebugDraw.prototype.SetFillAlpha = function(alpha) {
        if (alpha === void 0) alpha = 0;
        this.m_fillAlpha = alpha;
      };
      b2DebugDraw.prototype.GetFillAlpha = function() {
        return this.m_fillAlpha;
      };
      b2DebugDraw.prototype.SetXFormScale = function(xformScale) {
        if (xformScale === void 0) xformScale = 0;
        this.m_xformScale = xformScale;
      };
      b2DebugDraw.prototype.GetXFormScale = function() {
        return this.m_xformScale;
      };
      b2DebugDraw.prototype.DrawPolygon = function(vertices, vertexCount, color) {
        if (!vertexCount) return;
        var s = this.m_ctx;
        var drawScale = this.m_drawScale;
        s.beginPath();
        s.strokeStyle = this._color(color.color, this.m_alpha);
        s.moveTo(vertices[0].x * drawScale, vertices[0].y * drawScale);
        for (var i2 = 1; i2 < vertexCount; i2++) {
          s.lineTo(vertices[i2].x * drawScale, vertices[i2].y * drawScale);
        }
        s.lineTo(vertices[0].x * drawScale, vertices[0].y * drawScale);
        s.closePath();
        s.stroke();
      };
      b2DebugDraw.prototype.DrawSolidPolygon = function(vertices, vertexCount, color) {
        if (!vertexCount) return;
        var s = this.m_ctx;
        var drawScale = this.m_drawScale;
        s.beginPath();
        s.strokeStyle = this._color(color.color, this.m_alpha);
        s.fillStyle = this._color(color.color, this.m_fillAlpha);
        s.moveTo(vertices[0].x * drawScale, vertices[0].y * drawScale);
        for (var i2 = 1; i2 < vertexCount; i2++) {
          s.lineTo(vertices[i2].x * drawScale, vertices[i2].y * drawScale);
        }
        s.lineTo(vertices[0].x * drawScale, vertices[0].y * drawScale);
        s.closePath();
        s.fill();
        s.stroke();
      };
      b2DebugDraw.prototype.DrawCircle = function(center, radius, color) {
        if (!radius) return;
        var s = this.m_ctx;
        var drawScale = this.m_drawScale;
        s.beginPath();
        s.strokeStyle = this._color(color.color, this.m_alpha);
        s.arc(center.x * drawScale, center.y * drawScale, radius * drawScale, 0, Math.PI * 2, true);
        s.closePath();
        s.stroke();
      };
      b2DebugDraw.prototype.DrawSolidCircle = function(center, radius, axis, color) {
        if (!radius) return;
        var s = this.m_ctx, drawScale = this.m_drawScale, cx = center.x * drawScale, cy = center.y * drawScale;
        s.moveTo(0, 0);
        s.beginPath();
        s.strokeStyle = this._color(color.color, this.m_alpha);
        s.fillStyle = this._color(color.color, this.m_fillAlpha);
        s.arc(cx, cy, radius * drawScale, 0, Math.PI * 2, true);
        s.moveTo(cx, cy);
        s.lineTo((center.x + axis.x * radius) * drawScale, (center.y + axis.y * radius) * drawScale);
        s.closePath();
        s.fill();
        s.stroke();
      };
      b2DebugDraw.prototype.DrawSegment = function(p1, p2, color) {
        var s = this.m_ctx, drawScale = this.m_drawScale;
        s.strokeStyle = this._color(color.color, this.m_alpha);
        s.beginPath();
        s.moveTo(p1.x * drawScale, p1.y * drawScale);
        s.lineTo(p2.x * drawScale, p2.y * drawScale);
        s.closePath();
        s.stroke();
      };
      b2DebugDraw.prototype.DrawTransform = function(xf) {
        var s = this.m_ctx, drawScale = this.m_drawScale;
        s.beginPath();
        s.strokeStyle = this._color(16711680, this.m_alpha);
        s.moveTo(xf.position.x * drawScale, xf.position.y * drawScale);
        s.lineTo((xf.position.x + this.m_xformScale * xf.R.col1.x) * drawScale, (xf.position.y + this.m_xformScale * xf.R.col1.y) * drawScale);
        s.strokeStyle = this._color(65280, this.m_alpha);
        s.moveTo(xf.position.x * drawScale, xf.position.y * drawScale);
        s.lineTo((xf.position.x + this.m_xformScale * xf.R.col2.x) * drawScale, (xf.position.y + this.m_xformScale * xf.R.col2.y) * drawScale);
        s.closePath();
        s.stroke();
      };
    })();
    var i;
    for (i = 0; i < Box2D.postDefs.length; ++i) Box2D.postDefs[i]();
    delete Box2D.postDefs;
    return Box2D;
  }

  // src/core/safe-trig.ts
  var safe_trig_exports = {};
  __export(safe_trig_exports, {
    safeACos: () => safeACos,
    safeASin: () => safeASin,
    safeATan: () => safeATan,
    safeATan2: () => safeATan2,
    safeCos: () => safeCos,
    safeSin: () => safeSin,
    safeTan: () => safeTan
  });
  var round = (value) => Math.round(value * 1e7) / 1e7;
  var safeSin = (angle) => round(Math.sin(angle));
  var safeCos = (angle) => round(Math.cos(angle));
  var safeTan = (angle) => round(Math.tan(angle));
  var safeASin = (value) => round(Math.asin(value));
  var safeACos = (value) => round(Math.acos(value));
  var safeATan = (value) => round(Math.atan(value));
  var safeATan2 = (y, x) => round(Math.atan2(y, x));

  // src/core/backend.ts
  function createBackend() {
    return createBox2D(safe_trig_exports);
  }

  // src/shared/units.ts
  var TPS = 30;
  var DT = 1 / TPS;

  // src/core/classic-physics.ts
  var GRAVITY_Y = 20;
  var BASE_DENSITY = 1 / Math.PI;
  var MAX_FORCE = 12;
  var FLY_FORCE = 20;
  var HEAVY_MULTIPLIER = 3.7;
  var DISC_DENSITY_FRICTION = 1337e-6;
  var DISC_RESTITUTION = 0.95;
  var DISC_LINEAR_DAMPING = 0.01;
  var DISC_ANGULAR_DAMPING = 3.4;
  var STATIC_CATEGORY = 4;
  var WORLD_HALF_WIDTH = 730 / 2;
  var WORLD_HALF_HEIGHT = 500 / 2;
  var WORLD_FLOOR = 500;
  var WORLD_RADIUS = 850;
  var CANONICAL_DECIMAL_ID = /^(?:0|[1-9][0-9]*)$/;
  var INPUT_LEFT = 1;
  var INPUT_RIGHT = 2;
  var INPUT_UP = 4;
  var INPUT_DOWN = 8;
  var INPUT_HEAVY = 16;
  var INPUT_SECONDARY = 32;
  var FOOT_HALF_WIDTH = 0.3;
  var FOOT_HALF_HEIGHT = 0.2;
  var FOOT_OFFSET_X = -1;
  var FOOT_OFFSET_Y = 0;
  var WING_DENSITY = 0.2;
  var WING_FRICTION = 0.2;
  var WING_RESTITUTION = 0.7;
  var VTOL_IMPULSE = -0.8;
  var VTOL_WEAK_IMPULSE = 0.2;
  var ARROW_SPEED_BASE = 15;
  var ARROW_MIN_ANGLE_SPEED = 4;
  var ARROW_LIFETIME = 150;
  var ARROW_HALF_WIDTH = 0.5;
  var ARROW_HALF_HEIGHT = 0.25;
  var ARROW_DENSITY = 2.5;
  var ARROW_FRICTION = 0.5;
  var ARROW_RESTITUTION = 1;
  var ARROW_FIRE_ENERGY = 500;
  var GRAPPLE_ENERGY_THRESHOLD = 500;
  var GRAPPLE_ENERGY_DRAIN = 4;
  var GRAPPLE_ENERGY_RECHARGE = 3;
  var GRAPPLE_QUERY_RADIUS = 10;
  var GRAPPLE_BREAK_IMPULSE = 300;
  var GRAPPLE_SLACK_FREQUENCY = 0.01;
  var GRAPPLE_SWING_FREQUENCY = 2;
  var GRAPPLE_SWING_DAMPING = 0;
  var PROJECTILE_FIELDS = /* @__PURE__ */ new Set(["x", "y", "xv", "yv", "a", "av", "fte", "did", "shid", "type", "team", "shootTeam"]);
  var VTOL_VT = Object.freeze({
    none: 0,
    left: 1,
    right: 2,
    both: 3,
    downboth: 4,
    downleft: 5,
    downright: 6
  });
  function vtolMoveType(bits) {
    const up = (bits & INPUT_UP) !== 0;
    const down = (bits & INPUT_DOWN) !== 0;
    const left = (bits & INPUT_LEFT) !== 0;
    const right = (bits & INPUT_RIGHT) !== 0;
    if (up && left) return "right";
    if (up && right) return "left";
    if (up) return "both";
    if (down && left) return "downright";
    if (down && right) return "downleft";
    if (down) return "downboth";
    if (left && right) return "both";
    if (left) return "right";
    if (right) return "left";
    return "none";
  }
  function wrapDegrees(value) {
    return (value % 360 + 360) % 360;
  }
  function invalid(reason) {
    throw new Error(`Invalid Classic physics input: ${reason}`);
  }
  function isRecord(value) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }
  function ownData(value, key, label) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === void 0 || !("value" in descriptor)) invalid(`${label}.${key} must be an own data property`);
    return descriptor.value;
  }
  function finite(value, label) {
    if (typeof value !== "number" || !Number.isFinite(value)) invalid(`${label} must be a finite number`);
    return value;
  }
  function nonNegativeInteger(value, label) {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
      invalid(`${label} must be a nonnegative safe integer`);
    }
    return value;
  }
  function safeInteger(value, label) {
    if (typeof value !== "number" || !Number.isSafeInteger(value)) invalid(`${label} must be a safe integer`);
    return value;
  }
  function readBalances(value) {
    if (!Array.isArray(value)) invalid("options.balances must be an array");
    const balances = [];
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (descriptor === void 0) {
        balances[index] = 0;
        continue;
      }
      if (!("value" in descriptor)) invalid(`options.balances[${index}] must be an own data property`);
      const balance = descriptor.value;
      if (typeof balance !== "number" || !Number.isInteger(balance) || balance < -100 || balance > 100) {
        invalid(`options.balances[${index}] must be an integer from -100 to 100`);
      }
      balances[index] = balance;
    }
    return balances;
  }
  function readOptions(value) {
    if (!isRecord(value)) invalid("options must be a plain object");
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || ![
        "fly",
        "noCollision",
        "quality",
        "simulate",
        "balances",
        "mode",
        "teams",
        "teamCollision",
        "respawn",
        "ppm"
      ].includes(key)) {
        invalid(`options has unsupported field ${String(key)}`);
      }
    }
    const fly = ownData(value, "fly", "options");
    const noCollision = ownData(value, "noCollision", "options");
    const quality = ownData(value, "quality", "options");
    const simulate = ownData(value, "simulate", "options");
    const balances = Object.prototype.hasOwnProperty.call(value, "balances") ? readBalances(ownData(value, "balances", "options")) : [];
    if (typeof fly !== "boolean") invalid("options.fly must be a boolean");
    if (typeof noCollision !== "boolean") invalid("options.noCollision must be a boolean");
    if (quality !== 1 && quality !== 2) invalid("options.quality must be 1 or 2");
    if (typeof simulate !== "boolean") invalid("options.simulate must be a boolean");
    const mode = Object.prototype.hasOwnProperty.call(value, "mode") ? ownData(value, "mode", "options") : "b";
    if (mode !== "b" && mode !== "ar" && mode !== "ard" && mode !== "v" && mode !== "sp" && mode !== "bs")
      invalid("options.mode is unsupported");
    const teamsValue = Object.prototype.hasOwnProperty.call(value, "teams") ? ownData(value, "teams", "options") : void 0;
    if (teamsValue !== void 0 && !Array.isArray(teamsValue)) invalid("options.teams must be an array");
    const teams = [];
    if (teamsValue !== void 0) {
      for (let index = 0; index < teamsValue.length; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(teamsValue, String(index));
        if (descriptor === void 0) continue;
        if (!("value" in descriptor)) invalid(`options.teams[${index}] must be an own data property`);
        teams[index] = safeInteger(descriptor.value, `options.teams[${index}]`);
      }
    }
    const rawTeamCollision = Object.prototype.hasOwnProperty.call(value, "teamCollision") ? ownData(value, "teamCollision", "options") : false;
    if (typeof rawTeamCollision !== "boolean") invalid("options.teamCollision must be a boolean");
    const teamCollision = rawTeamCollision;
    const rawRespawn = Object.prototype.hasOwnProperty.call(value, "respawn") ? ownData(value, "respawn", "options") : false;
    if (typeof rawRespawn !== "boolean") invalid("options.respawn must be a boolean");
    const rawPpm = Object.prototype.hasOwnProperty.call(value, "ppm") ? ownData(value, "ppm", "options") : void 0;
    if (rawPpm !== void 0 && (typeof rawPpm !== "number" || !Number.isFinite(rawPpm) || rawPpm < 2 || rawPpm > 300)) {
      invalid("options.ppm must be a finite number in [2, 300]");
    }
    return {
      fly,
      noCollision,
      quality,
      simulate,
      balances,
      mode,
      teams,
      teamCollision,
      respawn: rawRespawn,
      ppm: rawPpm
    };
  }
  function readDiscs(value) {
    if (!Array.isArray(value)) invalid("discs must be an array");
    const seen = /* @__PURE__ */ new Set();
    const discs = value.map((raw, index) => {
      const label = `discs[${index}]`;
      if (!isRecord(raw)) invalid(`${label} must be a plain object`);
      const id = nonNegativeInteger(ownData(raw, "id", label), `${label}.id`);
      if (seen.has(id)) invalid(`duplicate disc id ${id}`);
      seen.add(id);
      const x = finite(ownData(raw, "x", label), `${label}.x`);
      const y = finite(ownData(raw, "y", label), `${label}.y`);
      const xv = finite(ownData(raw, "xv", label), `${label}.xv`);
      const yv = finite(ownData(raw, "yv", label), `${label}.yv`);
      const angle = finite(ownData(raw, "angle", label), `${label}.angle`);
      const angularVelocity = finite(ownData(raw, "angularVelocity", label), `${label}.angularVelocity`);
      const radius = finite(ownData(raw, "radius", label), `${label}.radius`);
      if (radius <= 0) invalid(`${label}.radius must be positive`);
      const energy = finite(ownData(raw, "energy", label), `${label}.energy`);
      const heavy = ownData(raw, "heavy", label);
      const alive = ownData(raw, "alive", label);
      if (typeof heavy !== "boolean") invalid(`${label}.heavy must be a boolean`);
      if (typeof alive !== "boolean") invalid(`${label}.alive must be a boolean`);
      const lhid = safeInteger(ownData(raw, "lhid", label), `${label}.lhid`);
      const lht = safeInteger(ownData(raw, "lht", label), `${label}.lht`);
      if (lht < 0 || lht > 120) invalid(`${label}.lht must be an integer in [0, 120]`);
      const ds = raw.ds === void 0 ? 0 : safeInteger(ownData(raw, "ds", label), `${label}.ds`);
      const da = raw.da === void 0 ? 270 : finite(ownData(raw, "da", label), `${label}.da`);
      const vt = raw.vt === void 0 ? 0 : safeInteger(ownData(raw, "vt", label), `${label}.vt`);
      if (ds < 0 || ds > 100 || da < 0 || da >= 360 || vt < 0 || vt > 6)
        invalid(`${label} has invalid native mode state`);
      const rawSwing = Object.prototype.hasOwnProperty.call(raw, "swing") ? ownData(raw, "swing", label) : void 0;
      let swing;
      if (rawSwing !== void 0) {
        if (!isRecord(rawSwing)) invalid(`${label}.swing must be a plain object`);
        for (const key of Reflect.ownKeys(rawSwing)) {
          if (typeof key !== "string" || !["b", "p", "l"].includes(key))
            invalid(`${label}.swing has unsupported field ${String(key)}`);
        }
        const swingB = nonNegativeInteger(ownData(rawSwing, "b", `${label}.swing`), `${label}.swing.b`);
        const swingP = ownData(rawSwing, "p", `${label}.swing`);
        if (!Array.isArray(swingP) || swingP.length !== 2) invalid(`${label}.swing.p must contain two numbers`);
        const swingL = finite(ownData(rawSwing, "l", `${label}.swing`), `${label}.swing.l`);
        if (swingL < 0) invalid(`${label}.swing.l must be nonnegative`);
        swing = {
          b: swingB,
          p: [finite(swingP[0], `${label}.swing.p[0]`), finite(swingP[1], `${label}.swing.p[1]`)],
          l: swingL
        };
      }
      const hasSpawn = (key) => Object.prototype.hasOwnProperty.call(raw, key);
      const sx = hasSpawn("sx") ? finite(ownData(raw, "sx", label), `${label}.sx`) : x;
      const sy = hasSpawn("sy") ? finite(ownData(raw, "sy", label), `${label}.sy`) : y;
      const sxv = hasSpawn("sxv") ? finite(ownData(raw, "sxv", label), `${label}.sxv`) : xv;
      const syv = hasSpawn("syv") ? finite(ownData(raw, "syv", label), `${label}.syv`) : yv;
      const ni = hasSpawn("ni") ? ownData(raw, "ni", label) : false;
      if (typeof ni !== "boolean") invalid(`${label}.ni must be a boolean`);
      return {
        id,
        x,
        y,
        xv,
        yv,
        angle,
        angularVelocity,
        radius,
        energy,
        heavy,
        alive,
        lhid,
        lht,
        sx,
        sy,
        sxv,
        syv,
        ni,
        ds,
        da,
        vt,
        ...swing === void 0 ? {} : { swing }
      };
    });
    for (const disc of discs) {
      if (disc.lhid === disc.id) {
        invalid(`discs[lhid=${disc.lhid}] must be -1 or another native player id`);
      }
    }
    return discs;
  }
  function readProjectiles(value, label) {
    if (!Array.isArray(value)) invalid(`${label} must be an array`);
    return value.map((raw, index) => {
      const item = `${label}[${index}]`;
      if (raw === void 0) return void 0;
      if (!isRecord(raw)) invalid(`${item} must be a plain object`);
      for (const key of Reflect.ownKeys(raw)) {
        if (typeof key !== "string" || !PROJECTILE_FIELDS.has(key)) {
          invalid(`${item} has unsupported field ${String(key)}`);
        }
      }
      if (ownData(raw, "type", item) !== "arrow") invalid(`${item}.type is unsupported`);
      const hasDid = Object.prototype.hasOwnProperty.call(raw, "did");
      const hasShid = Object.prototype.hasOwnProperty.call(raw, "shid");
      if (hasDid === hasShid) invalid(`${item} must provide exactly one of did or shid`);
      const did = nonNegativeInteger(hasDid ? ownData(raw, "did", item) : ownData(raw, "shid", item), `${item}.did`);
      const hasTeam = Object.prototype.hasOwnProperty.call(raw, "team");
      const hasShootTeam = Object.prototype.hasOwnProperty.call(raw, "shootTeam");
      if (hasTeam && hasShootTeam) invalid(`${item} must not provide both team and shootTeam`);
      const team = hasTeam ? safeInteger(ownData(raw, "team", item), `${item}.team`) : hasShootTeam ? safeInteger(ownData(raw, "shootTeam", item), `${item}.shootTeam`) : 0;
      return {
        x: finite(ownData(raw, "x", item), `${item}.x`),
        y: finite(ownData(raw, "y", item), `${item}.y`),
        a: finite(ownData(raw, "a", item), `${item}.a`),
        av: finite(ownData(raw, "av", item), `${item}.av`),
        did,
        xv: finite(ownData(raw, "xv", item), `${item}.xv`),
        yv: finite(ownData(raw, "yv", item), `${item}.yv`),
        fte: nonNegativeInteger(ownData(raw, "fte", item), `${item}.fte`),
        type: "arrow",
        team
      };
    });
  }
  function readFrame(value) {
    if (value === void 0) return {};
    if (!isRecord(value)) invalid("frame must be a plain object");
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || key !== "projectiles") {
        invalid(`frame has unsupported field ${String(key)}`);
      }
    }
    if (!Object.prototype.hasOwnProperty.call(value, "projectiles")) return {};
    return { projectiles: readProjectiles(ownData(value, "projectiles", "frame"), "frame.projectiles") };
  }
  function readPlatforms(value) {
    if (!Array.isArray(value)) invalid("platforms must be an array");
    return value.map((raw, index) => {
      const label = `platforms[${index}]`;
      if (!isRecord(raw)) invalid(`${label} must be a plain object`);
      const id = nonNegativeInteger(ownData(raw, "id", label), `${label}.id`);
      const bodyId = nonNegativeInteger(ownData(raw, "bodyId", label), `${label}.bodyId`);
      const shape = ownData(raw, "shape", label);
      if (shape !== "box" && shape !== "circle" && shape !== "polygon")
        invalid(`${label}.shape must be "box", "circle" or "polygon"`);
      const x = finite(ownData(raw, "x", label), `${label}.x`);
      const y = finite(ownData(raw, "y", label), `${label}.y`);
      const angle = finite(ownData(raw, "angle", label), `${label}.angle`);
      const color = finite(ownData(raw, "color", label), `${label}.color`);
      const friction = finite(ownData(raw, "friction", label), `${label}.friction`);
      const restitution = finite(ownData(raw, "restitution", label), `${label}.restitution`);
      if (friction > 1) invalid(`${label}.friction must be at most 1`);
      if (restitution < 0) invalid(`${label}.restitution must be non-negative`);
      const lethal = ownData(raw, "lethal", label);
      if (typeof lethal !== "boolean") invalid(`${label}.lethal must be a boolean`);
      const rawCapZone = Object.prototype.hasOwnProperty.call(raw, "capZone") ? ownData(raw, "capZone", label) : void 0;
      const rawCapType = Object.prototype.hasOwnProperty.call(raw, "capType") ? ownData(raw, "capType", label) : void 0;
      const capZone = rawCapZone === void 0 ? void 0 : nonNegativeInteger(rawCapZone, `${label}.capZone`);
      const capType = rawCapType === void 0 ? void 0 : nonNegativeInteger(rawCapType, `${label}.capType`);
      if (capZone === void 0 !== (capType === void 0))
        invalid(`${label} capZone and capType must be supplied together`);
      const rawNoGrapple = Object.prototype.hasOwnProperty.call(raw, "noGrapple") ? ownData(raw, "noGrapple", label) : void 0;
      const rawInnerGrapple = Object.prototype.hasOwnProperty.call(raw, "innerGrapple") ? ownData(raw, "innerGrapple", label) : void 0;
      if (rawNoGrapple !== void 0 && typeof rawNoGrapple !== "boolean")
        invalid(`${label}.noGrapple must be a boolean`);
      if (rawInnerGrapple !== void 0 && typeof rawInnerGrapple !== "boolean")
        invalid(`${label}.innerGrapple must be a boolean`);
      const grappleFlags = {
        ...rawNoGrapple === void 0 ? {} : { noGrapple: rawNoGrapple },
        ...rawInnerGrapple === void 0 ? {} : { innerGrapple: rawInnerGrapple }
      };
      const transformKeys = ["bodyX", "bodyY", "bodyAngle", "localX", "localY", "localAngle"];
      const transforms = {};
      const transformCount = transformKeys.filter((key) => Object.prototype.hasOwnProperty.call(raw, key)).length;
      if (transformCount !== 0 && transformCount !== transformKeys.length) {
        invalid(`${label} must provide all transforms or omit all of them`);
      }
      if (transformCount === transformKeys.length) {
        for (const key of transformKeys) transforms[key] = finite(ownData(raw, key, label), `${label}.${key}`);
      }
      if (shape === "box") {
        const width = finite(ownData(raw, "width", label), `${label}.width`);
        const height = finite(ownData(raw, "height", label), `${label}.height`);
        if (width <= 0 || height <= 0) invalid(`${label} box dimensions must be positive`);
        return {
          id,
          bodyId,
          shape,
          x,
          y,
          width,
          height,
          angle,
          color,
          friction,
          restitution,
          lethal,
          capZone,
          capType,
          ...transforms,
          ...grappleFlags
        };
      }
      if (shape === "polygon") {
        const rawVertices = ownData(raw, "vertices", label);
        if (!Array.isArray(rawVertices) || rawVertices.length < 3 || rawVertices.length > 100)
          invalid(`${label}.vertices must contain 3..100 points`);
        const vertices = rawVertices.map((rawVertex, index2) => {
          if (!Array.isArray(rawVertex) || rawVertex.length !== 2)
            invalid(`${label}.vertices[${index2}] must contain two numbers`);
          return [
            finite(rawVertex[0], `${label}.vertices[${index2}][0]`),
            finite(rawVertex[1], `${label}.vertices[${index2}][1]`)
          ];
        });
        return {
          id,
          bodyId,
          shape,
          x,
          y,
          vertices,
          angle,
          color,
          friction,
          restitution,
          lethal,
          capZone,
          capType,
          ...transforms,
          ...grappleFlags
        };
      }
      const radius = finite(ownData(raw, "radius", label), `${label}.radius`);
      if (radius <= 0) invalid(`${label}.radius must be positive`);
      return {
        id,
        bodyId,
        shape,
        x,
        y,
        radius,
        angle,
        color,
        friction,
        restitution,
        lethal,
        capZone,
        capType,
        ...transforms,
        ...grappleFlags
      };
    });
  }
  function readInputs(value, discs) {
    if (!isRecord(value)) invalid("inputs must be a plain object keyed by disc id");
    if (Object.getOwnPropertySymbols(value).length > 0) invalid("symbol input keys are not supported");
    const known = new Set(discs.map((disc) => disc.id));
    const inputs = /* @__PURE__ */ new Map();
    for (const key of Object.getOwnPropertyNames(value)) {
      if (!CANONICAL_DECIMAL_ID.test(key)) invalid(`input key ${JSON.stringify(key)} is not a canonical decimal disc id`);
      const id = Number(key);
      if (!known.has(id)) invalid(`input for unknown disc id ${key}`);
      const raw = ownData(value, key, "inputs");
      if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0 || raw > 63) {
        invalid(`input for disc ${key} must be an integer in [0, 63]`);
      }
      inputs.set(id, raw);
    }
    for (const disc of discs) {
      if (!inputs.has(disc.id)) invalid(`missing input for disc ${disc.id}`);
    }
    return inputs;
  }
  function platformTransforms(platform) {
    if (platform.bodyX === void 0) {
      return {
        bodyX: platform.x,
        bodyY: platform.y,
        bodyAngle: platform.angle,
        localX: 0,
        localY: 0,
        localAngle: 0
      };
    }
    return {
      bodyX: platform.bodyX,
      bodyY: platform.bodyY,
      bodyAngle: platform.bodyAngle,
      localX: platform.localX,
      localY: platform.localY,
      localAngle: platform.localAngle
    };
  }
  function clamp(value, minimum, maximum) {
    return Math.max(Math.min(value, maximum), minimum);
  }
  function canonicalRadius(balance) {
    return 1 + clamp((balance ?? 0) / 100, -0.95, 1);
  }
  function sortedDiscsForRelease(discs) {
    return discs.slice().sort((a, b) => a.id - b.id);
  }
  function createClassicPhysics() {
    const B = createBackend();
    const Vec2 = B.Common.Math.b2Vec2;
    let world = new B.Dynamics.b2World(new Vec2(0, GRAVITY_Y));
    world.SetWarmStarting(false);
    const listener = new B.Dynamics.b2ContactListener();
    let lethalHits = /* @__PURE__ */ new Set();
    let contactDiscs = /* @__PURE__ */ new Map();
    let contactNoCollision = false;
    let contactMode = "b";
    let contactTeams = [];
    let contactTeamCollision = false;
    let swingCollideDestroyEvents = [];
    let retainedSwings = /* @__PURE__ */ new Set();
    let arrowContacts = [];
    let capZoneContacts = [];
    let capZoneTeamGoals = [];
    const arrowContact = (contact, arrow, other) => {
      if (other && other.type === "disc") {
        const disc = contactDiscs.get(other.arrayID);
        if (other.arrayID === arrow.discID || contactTeamCollision && disc && (contactTeams[disc.id] ?? 1) === arrow.team) {
          contact.SetEnabled(false);
          return;
        }
        arrow.hitDiscsThisStep.push(other.arrayID);
        arrowContacts.push({ projectile: arrow.arrayID, disc: other.arrayID, world: false });
        if (contactMode === "ard") lethalHits.add(other.arrayID);
        return;
      }
      arrow.hitWorldThisStep = true;
      arrowContacts.push({ projectile: arrow.arrayID, disc: null, world: true });
    };
    listener.BeginContact = (contact) => {
      const fixtureA = contact.GetFixtureA();
      const fixtureB = contact.GetFixtureB();
      const dataA = fixtureA.GetUserData();
      const dataB = fixtureB.GetUserData();
      const bodyA = fixtureA.GetBody().GetUserData();
      const bodyB = fixtureB.GetBody().GetUserData();
      for (let index = 0; index < 2; index++) {
        const subjectData = index === 0 ? dataA : dataB;
        const body = index === 0 ? bodyA : bodyB;
        const other = index === 0 ? bodyB : bodyA;
        const otherData = index === 0 ? dataB : dataA;
        if (body && body.type === "disc" && otherData && otherData.death === true) lethalHits.add(body.arrayID);
        if (body && body.type === "disc" && other && other.type === "phys" && otherData && otherData.capzone === true) {
          if (otherData.capType === 1 && subjectData && subjectData.type === "discbody") {
            capZoneContacts.push({ zone: otherData.capID, fixtureId: otherData.fixtureID, disc: body.arrayID });
            contact.SetEnabled(false);
          } else if (subjectData && subjectData.type === "discwing") {
            contact.SetEnabled(false);
          }
        }
        if (body && body.type === "arrow" && other && other.type === "phys" && otherData && otherData.capzone === true) {
          contact.SetEnabled(false);
        }
        if (body && body.type === "phys" && other && other.type === "phys" && otherData && otherData.capzone === true && otherData.capType !== 1) {
          capZoneTeamGoals.push({ zone: otherData.capID, team: otherData.capType });
          contact.SetEnabled(false);
        }
        if (body && body.type === "disc" && other && other.type === "disc") {
          const discA = contactDiscs.get(body.arrayID);
          const discB = contactDiscs.get(other.arrayID);
          if (contactNoCollision || contactTeamCollision && discA && discB && (contactTeams[discA.id] ?? 1) === (contactTeams[discB.id] ?? 1)) {
            contact.SetEnabled(false);
          } else if (discA !== void 0 && discB !== void 0) {
            if (discA.swing !== void 0 && retainedSwings.has(discA.id)) swingCollideDestroyEvents.push(discA.id);
            if (discB.swing !== void 0 && retainedSwings.has(discB.id)) swingCollideDestroyEvents.push(discB.id);
            discA.lhid = discB.id;
            discB.lhid = discA.id;
            discA.lht = 120;
            discB.lht = 120;
          }
        }
        if (body && body.type === "arrow") arrowContact(contact, body, other);
      }
    };
    listener.PostSolve = (contact, impulse) => {
      const bodyA = contact.GetFixtureA().GetBody();
      const bodyB = contact.GetFixtureB().GetBody();
      const dataA = bodyA.GetUserData();
      const dataB = bodyB.GetUserData();
      if (dataA?.type === "disc" && dataB?.type === "phys") dataA.impulsesThisStep += impulse.normalImpulses[0];
      else if (dataA?.type === "phys" && dataB?.type === "disc") dataB.impulsesThisStep += impulse.normalImpulses[0];
    };
    let disposed = false;
    function stepWorld(rawDiscs, rawPlatforms, rawInputs, rawOptions, rawFrame) {
      if (disposed) throw new Error("Classic physics instance has been disposed");
      const discs = readDiscs(rawDiscs);
      const platforms = readPlatforms(rawPlatforms);
      const transforms = platforms.map(platformTransforms);
      const inputs = readInputs(rawInputs, discs);
      const options = readOptions(rawOptions);
      const frame = readFrame(rawFrame);
      const projectiles = frame.projectiles?.map((projectile) => projectile === void 0 ? void 0 : { ...projectile }) ?? [];
      if (projectiles.length > 0 && options.mode !== "ar" && options.mode !== "ard")
        invalid("projectiles require Arrow mode");
      if (options.mode !== "ar" && options.mode !== "ard" && options.mode !== "sp") {
        for (const bits of inputs.values())
          if (bits & INPUT_SECONDARY) invalid("secondary input requires Arrow or Grapple mode");
      }
      const releasedArrows = [];
      if (options.simulate && (options.mode === "ar" || options.mode === "ard")) {
        for (const disc of sortedDiscsForRelease(discs)) {
          const bits = inputs.get(disc.id);
          if (disc.alive && (bits & INPUT_SECONDARY) === 0 && disc.ds > 0) {
            const angle = disc.da * (Math.PI / 180);
            const speed = ARROW_SPEED_BASE + disc.ds;
            releasedArrows.push({
              x: disc.x + safeCos(angle),
              y: disc.y + safeSin(angle),
              a: angle,
              av: 0,
              did: disc.id,
              xv: safeCos(angle) * speed,
              yv: safeSin(angle) * speed,
              fte: ARROW_LIFETIME,
              type: "arrow",
              team: options.teams[disc.id] ?? 1
            });
          }
        }
      }
      const radii = new Map(discs.map((disc) => [disc.id, canonicalRadius(options.balances?.[disc.id])]));
      for (const disc of discs) {
        if (disc.lht !== 0) disc.lht -= 1;
        if (disc.lht === 0) disc.lhid = -1;
      }
      const bodyTransforms = /* @__PURE__ */ new Map();
      for (let index = 0; index < platforms.length; index++) {
        const platform = platforms[index];
        const transform = transforms[index];
        const key = JSON.stringify([transform.bodyX, transform.bodyY, transform.bodyAngle]);
        const existing = bodyTransforms.get(platform.bodyId);
        if (existing !== void 0 && existing !== key) {
          invalid("Shared static body requires matching explicit local transforms");
        }
        bodyTransforms.set(platform.bodyId, key);
      }
      world.novakReset();
      if (world.GetGravity().y !== GRAVITY_Y) world.SetGravity(new Vec2(0, GRAVITY_Y));
      contactDiscs = new Map(discs.map((disc) => [disc.id, disc]));
      contactNoCollision = options.noCollision;
      contactMode = options.mode;
      contactTeams = options.teams;
      contactTeamCollision = options.teamCollision;
      swingCollideDestroyEvents = [];
      retainedSwings = /* @__PURE__ */ new Set();
      arrowContacts = [];
      capZoneContacts = [];
      capZoneTeamGoals = [];
      world.SetContactListener(listener);
      lethalHits = /* @__PURE__ */ new Set();
      const Body = B.Dynamics.b2Body;
      const CircleShape = B.Collision.Shapes.b2CircleShape;
      const PolygonShape = B.Collision.Shapes.b2PolygonShape;
      const BodyDef = B.Dynamics.b2BodyDef;
      const FixtureDef = B.Dynamics.b2FixtureDef;
      const sortedDiscs = discs.slice().sort((left, right) => left.id - right.id);
      const created = /* @__PURE__ */ new Map();
      const energies = /* @__PURE__ */ new Map();
      const firedSwings = /* @__PURE__ */ new Set();
      const arrowDrawStates = /* @__PURE__ */ new Map();
      const vtolMoves = /* @__PURE__ */ new Map();
      const projectileBodies = /* @__PURE__ */ new Map();
      const projectileRecords = /* @__PURE__ */ new Map();
      const releasedIds = new Set(releasedArrows.map((arrow) => arrow.did));
      for (const [index, arrow] of projectiles.entries()) {
        if (!arrow) continue;
        const definition = new BodyDef();
        definition.type = Body.b2_dynamicBody;
        definition.position.Set(arrow.x, arrow.y);
        const velocity = new Vec2(arrow.xv, arrow.yv);
        if (velocity.Length() > ARROW_MIN_ANGLE_SPEED) {
          definition.angle = safeATan2(arrow.yv, arrow.xv);
          definition.angularVelocity = 0;
        } else {
          definition.angle = arrow.a;
          definition.angularVelocity = arrow.av;
        }
        definition.angularDamping = 0;
        definition.bullet = true;
        definition.userData = {
          type: arrow.type,
          arrayID: index,
          discID: arrow.did,
          hitDiscsThisStep: [],
          hitWorldThisStep: false,
          destroyThisStep: false,
          team: arrow.team,
          fte: arrow.fte
        };
        const body = world.CreateBody(definition);
        const shape = new PolygonShape();
        shape.SetAsOrientedBox(ARROW_HALF_WIDTH, ARROW_HALF_HEIGHT, new Vec2(0, 0), 0);
        const fixture = new FixtureDef();
        fixture.shape = shape;
        fixture.density = ARROW_DENSITY;
        fixture.friction = ARROW_FRICTION;
        fixture.restitution = ARROW_RESTITUTION;
        fixture.userData = { type: arrow.type, arrayID: index };
        body.CreateFixture(fixture);
        body.SetLinearVelocity(velocity);
        projectileBodies.set(index, body);
        projectileRecords.set(index, definition.userData);
      }
      for (const disc of sortedDiscs) {
        if (!disc.alive) continue;
        const bits = inputs.get(disc.id);
        const radius = radii.get(disc.id);
        const heavy = (bits & INPUT_HEAVY) !== 0;
        const arrowDrawing = (options.mode === "ar" || options.mode === "ard") && disc.ds !== 0;
        arrowDrawStates.set(disc.id, arrowDrawing);
        let energy = clamp(disc.energy, 0, 1e3);
        const retainedSwing = options.mode === "sp" && disc.swing !== void 0 && (bits & INPUT_SECONDARY) !== 0;
        if (retainedSwing) retainedSwings.add(disc.id);
        if (options.mode === "b" || options.mode === "v") {
          if (heavy) energy = Math.max(0, energy - 10);
          else energy = Math.min(1e3, energy + 5);
        } else if (options.mode === "sp") {
          if (retainedSwing) {
            energy = Math.max(0, energy - GRAPPLE_ENERGY_DRAIN);
            if (energy < GRAPPLE_ENERGY_THRESHOLD) {
              energy = 0;
              disc.swing = void 0;
            }
          } else {
            energy = Math.min(1e3, energy + GRAPPLE_ENERGY_RECHARGE);
          }
        } else if (options.simulate && (options.mode === "ar" || options.mode === "ard")) {
          energy = Math.min(1e3, energy + 8);
        }
        if (releasedIds.has(disc.id)) {
          energy = ARROW_FIRE_ENERGY;
          disc.ds = 0;
        }
        energies.set(disc.id, releasedIds.has(disc.id) ? ARROW_FIRE_ENERGY : energy);
        if (options.simulate && (options.mode === "ar" || options.mode === "ard") && (bits & INPUT_SECONDARY) !== 0 && energy === 1e3) {
          if (disc.ds < 100) disc.ds = disc.ds + 1;
          if ((bits & INPUT_LEFT) !== 0) disc.da = wrapDegrees(disc.da - 5);
          if ((bits & INPUT_RIGHT) !== 0) disc.da = wrapDegrees(disc.da + 5);
        }
        if (options.mode === "v" && options.simulate) {
          const move = vtolMoveType(bits);
          vtolMoves.set(disc.id, move);
          disc.vt = VTOL_VT[move];
        }
        const density = heavy && !arrowDrawing && options.mode !== "bs" ? BASE_DENSITY + HEAVY_MULTIPLIER * (energy / 1e3) * BASE_DENSITY : BASE_DENSITY;
        const bodyDefinition = new BodyDef();
        bodyDefinition.type = Body.b2_dynamicBody;
        bodyDefinition.position.Set(disc.x, disc.y);
        bodyDefinition.fixedRotation = options.mode !== "v";
        bodyDefinition.linearDamping = DISC_LINEAR_DAMPING;
        bodyDefinition.linearVelocity.Set(disc.xv, disc.yv);
        bodyDefinition.angularVelocity = disc.angularVelocity;
        bodyDefinition.angle = disc.angle;
        bodyDefinition.angularDamping = DISC_ANGULAR_DAMPING;
        bodyDefinition.bullet = true;
        bodyDefinition.userData = { type: "disc", arrayID: disc.id, impulsesThisStep: 0 };
        const body = world.CreateBody(bodyDefinition);
        const fixtureDefinition = new FixtureDef();
        fixtureDefinition.shape = new CircleShape(radius);
        fixtureDefinition.density = density;
        fixtureDefinition.friction = DISC_DENSITY_FRICTION;
        fixtureDefinition.restitution = DISC_RESTITUTION;
        fixtureDefinition.filter.categoryBits = 1;
        fixtureDefinition.filter.maskBits = 65535;
        fixtureDefinition.filter.groupIndex = 0;
        fixtureDefinition.userData = { type: "discbody" };
        body.CreateFixture(fixtureDefinition);
        if (options.mode === "v") {
          for (const offsetX of [FOOT_OFFSET_X, -FOOT_OFFSET_X]) {
            const wingDefinition = new FixtureDef();
            const wingShape = new PolygonShape();
            wingShape.SetAsOrientedBox(
              FOOT_HALF_WIDTH * radius,
              FOOT_HALF_HEIGHT * radius,
              new Vec2(offsetX * radius, FOOT_OFFSET_Y * radius),
              0
            );
            wingDefinition.shape = wingShape;
            wingDefinition.density = WING_DENSITY;
            wingDefinition.friction = WING_FRICTION;
            wingDefinition.restitution = WING_RESTITUTION;
            wingDefinition.filter.categoryBits = 1;
            wingDefinition.filter.maskBits = 65535;
            wingDefinition.filter.groupIndex = 0;
            wingDefinition.userData = { type: "discwing" };
            body.CreateFixture(wingDefinition);
          }
        }
        body.SetLinearVelocity(new Vec2(disc.xv, disc.yv));
        created.set(disc.id, body);
      }
      const staticBodies = /* @__PURE__ */ new Map();
      for (let platformIndex = 0; platformIndex < platforms.length; platformIndex++) {
        const platform = platforms[platformIndex];
        const transform = transforms[platformIndex];
        let body = staticBodies.get(platform.bodyId);
        if (!body) {
          const bodyDefinition = new BodyDef();
          bodyDefinition.type = Body.b2_staticBody;
          bodyDefinition.position.Set(transform.bodyX, transform.bodyY);
          bodyDefinition.angle = transform.bodyAngle;
          bodyDefinition.userData = { type: "phys", arrayID: platform.bodyId };
          body = world.CreateBody(bodyDefinition);
          staticBodies.set(platform.bodyId, body);
        }
        const fixtureDefinition = new FixtureDef();
        if (platform.shape === "box") {
          const shape = new PolygonShape();
          const halfWidth = platform.width / 2;
          const halfHeight = platform.height / 2;
          const cos = safeCos(transform.localAngle);
          const sin = safeSin(transform.localAngle);
          const vertices = [
            [halfWidth, -halfHeight],
            [halfWidth, halfHeight],
            [-halfWidth, halfHeight],
            [-halfWidth, -halfHeight]
          ].map(([x, y]) => new Vec2(cos * x - sin * y + transform.localX, sin * x + cos * y + transform.localY));
          shape.SetAsArray(vertices);
          fixtureDefinition.shape = shape;
        } else if (platform.shape === "circle") {
          fixtureDefinition.shape = new CircleShape(platform.radius);
          fixtureDefinition.shape.SetLocalPosition(new Vec2(transform.localX, transform.localY));
        } else {
          const shape = new PolygonShape();
          shape.SetAsArray(platform.vertices.map(([x, y]) => new Vec2(x + transform.localX, y + transform.localY)));
          fixtureDefinition.shape = shape;
        }
        fixtureDefinition.friction = platform.friction;
        fixtureDefinition.restitution = platform.restitution;
        fixtureDefinition.filter.categoryBits = STATIC_CATEGORY;
        fixtureDefinition.filter.maskBits = 65535;
        fixtureDefinition.filter.groupIndex = 0;
        fixtureDefinition.userData = {
          type: "phys",
          death: platform.lethal,
          fixtureID: platform.id,
          ...platform.capZone === void 0 ? {} : { capzone: true, capID: platform.capZone, capType: platform.capType },
          ...platform.noGrapple === true ? { noGrapple: true } : {},
          ...platform.innerGrapple === true ? { innerGrapple: true } : {}
        };
        body.CreateFixture(fixtureDefinition);
      }
      if (options.mode === "sp") {
        for (const disc of sortedDiscs) {
          if (!disc.alive || disc.swing === void 0 || !retainedSwings.has(disc.id)) continue;
          const discBody = created.get(disc.id);
          const targetBody = staticBodies.get(disc.swing.b);
          if (discBody === void 0 || targetBody === void 0) continue;
          const anchorWorld = targetBody.GetWorldPoint(new Vec2(disc.swing.p[0], disc.swing.p[1]));
          const discPosition = discBody.GetPosition();
          const distanceFromPlayer = Math.sqrt(
            (discPosition.x - anchorWorld.x) ** 2 + (discPosition.y - anchorWorld.y) ** 2
          );
          const jointDefinition = new B.Dynamics.Joints.b2DistanceJointDef();
          jointDefinition.bodyA = discBody;
          jointDefinition.bodyB = targetBody;
          jointDefinition.localAnchorA.Set(0, 0);
          jointDefinition.localAnchorB.Set(disc.swing.p[0], disc.swing.p[1]);
          jointDefinition.length = disc.swing.l;
          jointDefinition.frequencyHz = distanceFromPlayer < disc.swing.l ? GRAPPLE_SLACK_FREQUENCY : GRAPPLE_SWING_FREQUENCY;
          jointDefinition.dampingRatio = GRAPPLE_SWING_DAMPING;
          jointDefinition.collideConnected = true;
          world.CreateJoint(jointDefinition);
        }
      }
      if (options.simulate) {
        for (const disc of sortedDiscs) {
          if (!disc.alive) continue;
          const bits = inputs.get(disc.id);
          const body = created.get(disc.id);
          const radius = radii.get(disc.id);
          const radiusSquared = Math.PI * radius * radius / (Math.PI * 1 * 1);
          const arrowDrawing = arrowDrawStates.get(disc.id);
          if (options.mode !== "v" && !arrowDrawing) {
            const force = new Vec2(0, 0);
            const maximum = (options.fly ? FLY_FORCE : MAX_FORCE) * radiusSquared;
            if ((bits & INPUT_UP) !== 0) force.y = -maximum;
            else if ((bits & INPUT_DOWN) !== 0) force.y = maximum;
            if ((bits & INPUT_LEFT) !== 0) force.x = -maximum;
            else if ((bits & INPUT_RIGHT) !== 0) force.x = maximum;
            if ((bits & INPUT_HEAVY) !== 0) force.Multiply(0.7);
            body.ApplyForce(force, body.GetWorldCenter());
          }
          if (options.mode === "v" && options.simulate) {
            const move = vtolMoves.get(disc.id) ?? "none";
            if (move !== "none") {
              const down = move === "downboth" || move === "downleft" || move === "downright";
              const strength = (down ? -VTOL_IMPULSE : VTOL_IMPULSE) * radiusSquared;
              const weakStrength = strength * VTOL_WEAK_IMPULSE;
              const fullImpulse = body.GetWorldVector(new Vec2(0, strength));
              const weakImpulse = body.GetWorldVector(new Vec2(0, weakStrength));
              const leftPoint = body.GetWorldPoint(
                new Vec2(FOOT_OFFSET_X * radiusSquared, FOOT_OFFSET_Y * radiusSquared)
              );
              const rightPoint = body.GetWorldPoint(
                new Vec2(-FOOT_OFFSET_X * radiusSquared, FOOT_OFFSET_Y * radiusSquared)
              );
              if (move === "both" || move === "downboth") {
                body.ApplyImpulse(fullImpulse, leftPoint);
                body.ApplyImpulse(fullImpulse, rightPoint);
              } else if (move === "left" || move === "downright") {
                body.ApplyImpulse(fullImpulse, leftPoint);
                body.ApplyImpulse(weakImpulse, rightPoint);
              } else {
                body.ApplyImpulse(weakImpulse, leftPoint);
                body.ApplyImpulse(fullImpulse, rightPoint);
              }
            }
          }
          if (options.mode === "sp" && disc.swing === void 0 && (bits & INPUT_SECONDARY) !== 0 && energies.get(disc.id) > GRAPPLE_ENERGY_THRESHOLD) {
            const discPosition = new Vec2(disc.x, disc.y);
            const candidates = [];
            const aabb = new B.Collision.b2AABB();
            aabb.lowerBound = new Vec2(discPosition.x - GRAPPLE_QUERY_RADIUS, discPosition.y - GRAPPLE_QUERY_RADIUS);
            aabb.upperBound = new Vec2(discPosition.x + GRAPPLE_QUERY_RADIUS, discPosition.y + GRAPPLE_QUERY_RADIUS);
            world.QueryAABB((fixture) => {
              const bodyData = fixture.GetBody().GetUserData();
              const fixtureData = fixture.GetUserData();
              if (bodyData?.type !== "phys" || fixtureData?.capzone === true || fixtureData?.noGrapple === true)
                return true;
              candidates.push(fixture);
              return true;
            }, aabb);
            const scored = [];
            for (const fixture of candidates) {
              const shape = fixture.GetShape();
              const targetBody = fixture.GetBody();
              if (shape.GetType() === 0) {
                const center = targetBody.GetWorldPoint(shape.GetLocalPosition());
                const offset = new Vec2(discPosition.x - center.x, discPosition.y - center.y);
                const centerDistance = offset.Length();
                const hitLength = centerDistance - shape.GetRadius();
                if (hitLength < GRAPPLE_QUERY_RADIUS) {
                  const hitRatio = centerDistance > 0 ? hitLength / centerDistance : 0;
                  const anchor = new Vec2(discPosition.x - offset.x * hitRatio, discPosition.y - offset.y * hitRatio);
                  scored.push({ body: targetBody, fixture, wp: anchor, d: hitLength });
                }
              } else {
                const vertices = shape.GetVertices();
                for (let vertexIndex = 0; vertexIndex < vertices.length; vertexIndex++) {
                  const nextIndex = vertexIndex + 1 >= vertices.length ? 0 : vertexIndex + 1;
                  const start = targetBody.GetWorldPoint(vertices[vertexIndex]);
                  const end = targetBody.GetWorldPoint(vertices[nextIndex]);
                  const segmentX = end.x - start.x;
                  const segmentY = end.y - start.y;
                  const lengthSquared = segmentX * segmentX + segmentY * segmentY;
                  let ratio = lengthSquared > 0 ? ((discPosition.x - start.x) * segmentX + (discPosition.y - start.y) * segmentY) / lengthSquared : 0;
                  ratio = Math.max(0, Math.min(1, ratio));
                  const projection = new Vec2(start.x + segmentX * ratio, start.y + segmentY * ratio);
                  const distance = Math.sqrt((projection.x - discPosition.x) ** 2 + (projection.y - discPosition.y) ** 2);
                  if (distance < GRAPPLE_QUERY_RADIUS) {
                    scored.push({ body: targetBody, fixture, wp: projection, d: distance });
                  }
                }
              }
            }
            scored.sort((left, right) => left.d - right.d);
            for (const candidate of scored) {
              if (candidate.fixture.GetUserData()?.innerGrapple === true || candidate.fixture.TestPoint(discPosition) === false) {
                const localPoint = candidate.body.GetLocalPoint(candidate.wp);
                disc.swing = {
                  b: candidate.body.GetUserData().arrayID,
                  p: [localPoint.x, localPoint.y],
                  l: Math.sqrt((candidate.wp.x - discPosition.x) ** 2 + (candidate.wp.y - discPosition.y) ** 2)
                };
                firedSwings.add(disc.id);
                break;
              }
            }
          }
          if ((bits & INPUT_UP) !== 0 && Math.abs(body.GetLinearVelocity().y) < 4) {
            const start = new Vec2(disc.x, disc.y);
            const end = new Vec2(disc.x, disc.y + (radius + 0.15));
            world.RayCast(
              (fixture) => {
                const bodyData = fixture.GetBody().GetUserData();
                if (!bodyData || bodyData.type !== "phys") return -1;
                const fixtureData = fixture.GetUserData();
                const maskBits = fixture.GetFilterData().maskBits;
                const collidesWithDisc = (1 & maskBits) === 1;
                if (!fixtureData || fixtureData.death === true || !collidesWithDisc) return -1;
                body.GetLinearVelocity().y -= 10;
                return 0;
              },
              start,
              end
            );
          }
        }
        const velocityIterations = options.quality === 2 ? 15 : 2;
        const positionIterations = options.quality === 2 ? 15 : 6;
        world.Step(DT, velocityIterations, positionIterations);
      }
      world.ClearForces();
      const deathCauses = /* @__PURE__ */ new Map();
      for (const disc of discs) {
        if (!disc.alive || !lethalHits.has(disc.id)) continue;
        deathCauses.set(disc.id, options.mode === "ard" ? "arrow" : "lethal-contact");
      }
      if (options.ppm !== void 0) {
        const floor = WORLD_FLOOR / options.ppm;
        const radius = WORLD_RADIUS / options.ppm;
        const centerX = WORLD_HALF_WIDTH / options.ppm;
        const centerY = WORLD_HALF_HEIGHT / options.ppm;
        for (const disc of discs) {
          if (!disc.alive) continue;
          const body = created.get(disc.id);
          if (body === void 0) continue;
          const position = body.GetPosition();
          const radial = Math.sqrt((position.x - centerX) ** 2 + (position.y - centerY) ** 2);
          if (position.y > floor || radial > radius) deathCauses.set(disc.id, "out-of-world");
        }
      }
      const output = discs.map((disc) => {
        const body = created.get(disc.id);
        if (body === void 0) {
          return { ...disc, radius: radii.get(disc.id), ni: false };
        }
        const cause = deathCauses.get(disc.id);
        const respawned = cause !== void 0 && cause !== "capture" && options.respawn === true;
        const x = respawned ? disc.sx : body.GetPosition().x;
        const y = respawned ? disc.sy : body.GetPosition().y;
        const xv = respawned ? disc.sxv : body.GetLinearVelocity().x;
        const yv = respawned ? disc.syv : body.GetLinearVelocity().y;
        let swing;
        let energy = energies.get(disc.id);
        if (options.mode === "sp") {
          if (retainedSwings.has(disc.id)) {
            const impulse = body.GetUserData().impulsesThisStep;
            if (!swingCollideDestroyEvents.includes(disc.id) && impulse < GRAPPLE_BREAK_IMPULSE) {
              swing = disc.swing;
            } else {
              energy = 0;
            }
          } else if (firedSwings.has(disc.id)) {
            swing = disc.swing;
          }
          if (respawned) swing = void 0;
        }
        return {
          id: disc.id,
          x,
          y,
          xv,
          yv,
          angle: body.GetAngle(),
          angularVelocity: body.GetAngularVelocity(),
          radius: radii.get(disc.id),
          energy,
          heavy: (inputs.get(disc.id) & INPUT_HEAVY) !== 0,
          alive: disc.alive && (cause === void 0 || respawned),
          lhid: disc.lhid,
          lht: disc.lht,
          sx: disc.sx,
          sy: disc.sy,
          sxv: disc.sxv,
          syv: disc.syv,
          ni: respawned,
          ds: disc.ds,
          da: disc.da,
          vt: disc.vt,
          ...swing === void 0 ? {} : { swing }
        };
      });
      const outputProjectiles = Array.from(
        { length: projectiles.length },
        () => void 0
      );
      projectiles.forEach((arrow, index) => {
        if (!arrow) return;
        const record5 = projectileRecords.get(index);
        const body = projectileBodies.get(index);
        if (!body || !record5 || record5.destroyThisStep || record5.fte <= 0) return;
        outputProjectiles[index] = {
          x: body.GetPosition().x,
          y: body.GetPosition().y,
          xv: body.GetLinearVelocity().x,
          yv: body.GetLinearVelocity().y,
          a: body.GetAngle(),
          av: body.GetAngularVelocity(),
          did: arrow.did,
          fte: Math.max(0, arrow.fte - 1),
          type: arrow.type,
          team: arrow.team
        };
      });
      while (outputProjectiles.length > 0 && outputProjectiles[outputProjectiles.length - 1] === void 0)
        outputProjectiles.pop();
      outputProjectiles.push(...releasedArrows);
      const outputPlatforms = Object.freeze(
        platforms.map((platform, index) => {
          const transform = transforms[index];
          const body = staticBodies.get(platform.bodyId);
          const position = body.GetPosition();
          const bodyX = position.x;
          const bodyY = position.y;
          const bodyAngle = body.GetAngle();
          const cos = safeCos(bodyAngle);
          const sin = safeSin(bodyAngle);
          return Object.freeze({
            id: platform.id,
            bodyId: platform.bodyId,
            shape: platform.shape,
            ...platform.shape === "box" ? { width: platform.width, height: platform.height } : platform.shape === "circle" ? { radius: platform.radius } : { vertices: platform.vertices.map((vertex) => [...vertex]) },
            bodyX,
            bodyY,
            bodyAngle,
            localX: transform.localX,
            localY: transform.localY,
            localAngle: transform.localAngle,
            x: bodyX + cos * transform.localX - sin * transform.localY,
            y: bodyY + sin * transform.localX + cos * transform.localY,
            angle: bodyAngle + transform.localAngle,
            color: platform.color,
            friction: platform.friction,
            restitution: platform.restitution,
            lethal: platform.lethal,
            ...platform.capZone === void 0 ? {} : { capZone: platform.capZone, capType: platform.capType },
            ...platform.noGrapple === true ? { noGrapple: true } : {},
            ...platform.innerGrapple === true ? { innerGrapple: true } : {}
          });
        })
      );
      while (world.GetBodyList()) world.DestroyBody(world.GetBodyList());
      while (world.GetJointList()) world.DestroyJoint(world.GetJointList());
      const hits = output.filter((disc) => disc.lht > 0 && disc.lhid >= 0).map((disc) => Object.freeze({ player: disc.id, other: disc.lhid }));
      const deaths = Array.from(deathCauses, ([id, cause]) => {
        const body = created.get(id);
        const position = body?.GetPosition();
        const velocity = body?.GetLinearVelocity();
        return Object.freeze({
          id,
          cause,
          ...body === void 0 ? {} : { x: position.x, y: position.y, xv: velocity.x, yv: velocity.y }
        });
      });
      return {
        discs: output,
        platforms: outputPlatforms,
        projectiles: outputProjectiles,
        arrowContacts,
        capZoneContacts,
        capZoneTeamGoals,
        hits,
        deaths
      };
    }
    function step(discs, platforms, inputs, options, frame) {
      return stepWorld(discs, platforms, inputs, options, frame).discs;
    }
    return {
      step,
      stepWorld,
      stepDetailed: stepWorld,
      dispose() {
        if (disposed) return;
        disposed = true;
        lethalHits = /* @__PURE__ */ new Set();
        world.novakReset();
        world = null;
      }
    };
  }

  // src/core/native-map-state.ts
  function fail(reason) {
    throw new Error(`Invalid native map state: ${reason}`);
  }
  function record(value, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) fail(`${label} must be an object`);
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) fail(`${label} must be a plain object`);
    return value;
  }
  function own(value, key, label) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === void 0 || !("value" in descriptor)) fail(`${label}.${key} must be an own data property`);
    return descriptor.value;
  }
  function number(value, label) {
    if (typeof value !== "number" || !Number.isFinite(value)) fail(`${label} must be finite`);
    return value;
  }
  function integer(value, label) {
    if (!Number.isSafeInteger(value)) fail(`${label} must be a safe integer`);
    return value;
  }
  function bool(value, label) {
    if (typeof value !== "boolean") fail(`${label} must be boolean`);
    return value;
  }
  function point(value, label) {
    if (!Array.isArray(value) || value.length !== 2) fail(`${label} must be a two-number array`);
    const read = (index) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (descriptor === void 0 || !("value" in descriptor)) fail(`${label}[${index}] must be an own data property`);
      return descriptor.value;
    };
    return [number(read(0), `${label}[0]`), number(read(1), `${label}[1]`)];
  }
  function nullableNumber(value, label) {
    return value === null ? null : number(value, label);
  }
  function nullableBoolean(value, label) {
    return value === null ? null : bool(value, label);
  }
  function optionalString(raw, key, label) {
    if (!Object.prototype.hasOwnProperty.call(raw, key)) return void 0;
    const value = own(raw, key, label);
    if (value !== void 0 && typeof value !== "string") fail(`${label}.${key} must be a string`);
    return value;
  }
  function rotate(x, y, angle) {
    const cos = safeCos(angle);
    const sin = safeSin(angle);
    return [cos * x - sin * y, sin * x + cos * y];
  }
  function slots(value, label, convert) {
    if (!Array.isArray(value)) fail(`${label} must be an array`);
    const output = new Array(value.length);
    for (let index = 0; index < value.length; index++) {
      if (!Object.prototype.hasOwnProperty.call(value, String(index))) continue;
      const entry = own(value, String(index), label);
      if (entry === null || entry === void 0) {
        output[index] = null;
        continue;
      }
      output[index] = convert(entry, index);
    }
    return output;
  }
  function normalizeShape(rawValue, index, ppm, authored) {
    const label = `physics.shapes[${index}]`;
    const raw = record(rawValue, label);
    const type = own(raw, "type", label);
    const c = point(own(raw, "c", label), `${label}.c`);
    const centre = authored ? [c[0] / ppm, c[1] / ppm] : c;
    const angle = number(Object.prototype.hasOwnProperty.call(raw, "a") ? own(raw, "a", label) : 0, `${label}.a`);
    const sk = bool(Object.prototype.hasOwnProperty.call(raw, "sk") ? own(raw, "sk", label) : false, `${label}.sk`);
    if (type === "bx") {
      const width = number(own(raw, "w", label), `${label}.w`);
      const height = number(own(raw, "h", label), `${label}.h`);
      if (width <= 0 || height <= 0) fail(`${label} dimensions must be positive`);
      return { type, c: centre, a: angle, w: authored ? width / ppm : width, h: authored ? height / ppm : height, sk };
    }
    if (type === "ci") {
      const radius = number(own(raw, "r", label), `${label}.r`);
      if (radius <= 0) fail(`${label}.r must be positive`);
      return { type, c: centre, a: angle, r: authored ? radius / ppm : radius, sk };
    }
    if (type === "po") {
      const scale = number(Object.prototype.hasOwnProperty.call(raw, "s") ? own(raw, "s", label) : 1, `${label}.s`);
      const rawVertices = own(raw, "v", label);
      if (!Array.isArray(rawVertices)) fail(`${label}.v must be an array`);
      const vertices = [];
      for (let vertexIndex = 0; vertexIndex < rawVertices.length; vertexIndex++) {
        let vertex = point(own(rawVertices, String(vertexIndex), `${label}.v`), `${label}.v[${vertexIndex}]`);
        if (authored) {
          const scaledX = vertex[0] / ppm * scale;
          const scaledY = vertex[1] / ppm * scale;
          const rotated = rotate(scaledX, scaledY, angle);
          vertex = [rotated[0] + centre[0], rotated[1] + centre[1]];
        }
        const previous = vertices[vertices.length - 1];
        if (previous && previous[0] === vertex[0] && previous[1] === vertex[1]) continue;
        vertices.push(vertex);
      }
      return { type, c: centre, a: angle, s: scale, v: vertices, sk };
    }
    if (type === "ch") fail(`${label} chain shapes are unsupported by native Physics.step`);
    fail(`${label}.type ${String(type)} is unsupported`);
  }
  function normalizeFixture(rawValue, index) {
    const label = `physics.fixtures[${index}]`;
    const raw = record(rawValue, label);
    const sh = integer(own(raw, "sh", label), `${label}.sh`);
    if (sh < 0) fail(`${label}.sh must be nonnegative`);
    const f = number(Object.prototype.hasOwnProperty.call(raw, "f") ? own(raw, "f", label) : 0, `${label}.f`);
    return {
      sh,
      ...optionalString(raw, "n", label) === void 0 ? {} : { n: optionalString(raw, "n", label) },
      fr: Object.prototype.hasOwnProperty.call(raw, "fr") ? nullableNumber(own(raw, "fr", label), `${label}.fr`) : null,
      fp: Object.prototype.hasOwnProperty.call(raw, "fp") ? nullableBoolean(own(raw, "fp", label), `${label}.fp`) : null,
      re: Object.prototype.hasOwnProperty.call(raw, "re") ? nullableNumber(own(raw, "re", label), `${label}.re`) : null,
      de: Object.prototype.hasOwnProperty.call(raw, "de") ? nullableNumber(own(raw, "de", label), `${label}.de`) : null,
      f,
      d: bool(Object.prototype.hasOwnProperty.call(raw, "d") ? own(raw, "d", label) : false, `${label}.d`),
      np: bool(Object.prototype.hasOwnProperty.call(raw, "np") ? own(raw, "np", label) : false, `${label}.np`),
      ng: bool(Object.prototype.hasOwnProperty.call(raw, "ng") ? own(raw, "ng", label) : false, `${label}.ng`),
      ig: bool(Object.prototype.hasOwnProperty.call(raw, "ig") ? own(raw, "ig", label) : false, `${label}.ig`)
    };
  }
  function normalizeForceZone(rawValue, label) {
    if (rawValue === void 0) return { on: false, x: 0, y: 0, d: true, p: true, a: true, t: 0, cf: 0 };
    const raw = record(rawValue, label);
    const zone = {
      on: bool(Object.prototype.hasOwnProperty.call(raw, "on") ? own(raw, "on", label) : false, `${label}.on`),
      x: number(Object.prototype.hasOwnProperty.call(raw, "x") ? own(raw, "x", label) : 0, `${label}.x`),
      y: number(Object.prototype.hasOwnProperty.call(raw, "y") ? own(raw, "y", label) : 0, `${label}.y`),
      d: bool(Object.prototype.hasOwnProperty.call(raw, "d") ? own(raw, "d", label) : true, `${label}.d`),
      p: bool(Object.prototype.hasOwnProperty.call(raw, "p") ? own(raw, "p", label) : true, `${label}.p`),
      a: bool(Object.prototype.hasOwnProperty.call(raw, "a") ? own(raw, "a", label) : true, `${label}.a`),
      t: number(Object.prototype.hasOwnProperty.call(raw, "t") ? own(raw, "t", label) : 0, `${label}.t`),
      cf: number(Object.prototype.hasOwnProperty.call(raw, "cf") ? own(raw, "cf", label) : 0, `${label}.cf`)
    };
    return zone;
  }
  function normalizeBody(rawValue, index, ppm, authored) {
    const label = `physics.bodies[${index}]`;
    const raw = record(rawValue, label);
    const rawSettings = record(own(raw, "s", label), `${label}.s`);
    const settingsLabel = `${label}.s`;
    const type = own(rawSettings, "type", settingsLabel);
    if (type !== "s" && type !== "d" && type !== "k") fail(`${settingsLabel}.type must be s, d or k`);
    const category = integer(own(rawSettings, "f_c", settingsLabel), `${settingsLabel}.f_c`);
    if (category < 0 || category > 4) fail(`${settingsLabel}.f_c must be in [0, 4]`);
    const s = {
      type,
      ...optionalString(rawSettings, "n", settingsLabel) === void 0 ? {} : { n: optionalString(rawSettings, "n", settingsLabel) },
      fric: number(own(rawSettings, "fric", settingsLabel), `${settingsLabel}.fric`),
      fricp: bool(own(rawSettings, "fricp", settingsLabel), `${settingsLabel}.fricp`),
      re: number(own(rawSettings, "re", settingsLabel), `${settingsLabel}.re`),
      de: number(own(rawSettings, "de", settingsLabel), `${settingsLabel}.de`),
      ld: number(own(rawSettings, "ld", settingsLabel), `${settingsLabel}.ld`),
      ad: number(own(rawSettings, "ad", settingsLabel), `${settingsLabel}.ad`),
      fr: bool(own(rawSettings, "fr", settingsLabel), `${settingsLabel}.fr`),
      bu: bool(own(rawSettings, "bu", settingsLabel), `${settingsLabel}.bu`),
      f_c: category,
      f_p: bool(own(rawSettings, "f_p", settingsLabel), `${settingsLabel}.f_p`),
      f_1: bool(own(rawSettings, "f_1", settingsLabel), `${settingsLabel}.f_1`),
      f_2: bool(own(rawSettings, "f_2", settingsLabel), `${settingsLabel}.f_2`),
      f_3: bool(own(rawSettings, "f_3", settingsLabel), `${settingsLabel}.f_3`),
      f_4: bool(own(rawSettings, "f_4", settingsLabel), `${settingsLabel}.f_4`)
    };
    const p = point(own(raw, "p", label), `${label}.p`);
    const lv = point(own(raw, "lv", label), `${label}.lv`);
    const cfValue = Object.prototype.hasOwnProperty.call(raw, "cf") ? own(raw, "cf", label) : void 0;
    const cfRaw = cfValue === void 0 ? void 0 : record(cfValue, `${label}.cf`);
    const rawCF = {
      x: number(
        cfRaw && Object.prototype.hasOwnProperty.call(cfRaw, "x") ? own(cfRaw, "x", `${label}.cf`) : 0,
        `${label}.cf.x`
      ),
      y: number(
        cfRaw && Object.prototype.hasOwnProperty.call(cfRaw, "y") ? own(cfRaw, "y", `${label}.cf`) : 0,
        `${label}.cf.y`
      ),
      ct: number(
        cfRaw && Object.prototype.hasOwnProperty.call(cfRaw, "ct") ? own(cfRaw, "ct", `${label}.cf`) : 0,
        `${label}.cf.ct`
      ),
      w: bool(
        cfRaw && Object.prototype.hasOwnProperty.call(cfRaw, "w") ? own(cfRaw, "w", `${label}.cf`) : true,
        `${label}.cf.w`
      )
    };
    const cf = authored ? { ...rawCF, x: rawCF.x / 30, y: rawCF.y / 30, ct: rawCF.ct / 30 } : rawCF;
    const fxValue = own(raw, "fx", label);
    if (!Array.isArray(fxValue)) fail(`${label}.fx must be an array`);
    const fx = fxValue.map((value, fixtureIndex) => {
      const id = integer(value, `${label}.fx[${fixtureIndex}]`);
      if (id < 0) fail(`${label}.fx[${fixtureIndex}] must be nonnegative`);
      return id;
    });
    if (new Set(fx).size !== fx.length) fail(`${label}.fx contains a duplicate fixture`);
    const body = {
      s,
      p: authored ? [(p[0] + 365) / ppm, (p[1] + 250) / ppm] : p,
      a: number(own(raw, "a", label), `${label}.a`),
      lv: type === "s" && authored ? [0, 0] : lv,
      av: type === "s" && authored ? 0 : number(own(raw, "av", label), `${label}.av`),
      cf: type === "s" && authored ? { ...cf, x: 0, y: 0, ct: 0 } : cf,
      fz: normalizeForceZone(
        Object.prototype.hasOwnProperty.call(raw, "fz") ? own(raw, "fz", label) : void 0,
        `${label}.fz`
      ),
      fx
    };
    if (type === "s" && authored) number(own(raw, "av", label), `${label}.av`);
    return body;
  }
  function jointBodies(raw, label) {
    const ba = integer(own(raw, "ba", label), `${label}.ba`);
    const bb = integer(own(raw, "bb", label), `${label}.bb`);
    if (ba < -2 || bb < -2) fail(`${label} body indices must be -2, -1 or nonnegative`);
    return { ba, bb };
  }
  function jointBase(raw, label, ppm, authored) {
    const bodies = jointBodies(raw, label);
    const ba = authored && bodies.ba === -2 ? -1 : bodies.ba;
    const bb = authored && bodies.bb === -2 ? -1 : bodies.bb;
    const d = record(own(raw, "d", label), `${label}.d`);
    const rawBreak = number(
      Object.prototype.hasOwnProperty.call(d, "bf") ? own(d, "bf", `${label}.d`) : 0,
      `${label}.d.bf`
    );
    return {
      ba,
      bb,
      d,
      common: {
        cc: bool(Object.prototype.hasOwnProperty.call(d, "cc") ? own(d, "cc", `${label}.d`) : false, `${label}.d.cc`),
        bf: authored && rawBreak > 0 ? rawBreak / (ppm * ppm) : rawBreak,
        ...Object.prototype.hasOwnProperty.call(d, "dl") ? { dl: bool(own(d, "dl", `${label}.d`), `${label}.d.dl`) } : {}
      }
    };
  }
  function normalizeJoint(rawValue, index, bodies, ppm, authored) {
    const label = `physics.joints[${index}]`;
    const raw = record(rawValue, label);
    const type = own(raw, "type", label);
    if (type === "g") fail(`${label}.type g is unsupported`);
    if (type !== "rv" && type !== "p" && type !== "d" && type !== "lpj" && type !== "lsj")
      fail(`${label}.type ${String(type)} is unsupported`);
    const base = jointBase(raw, label, ppm, authored);
    const resolveBody = (id, side) => {
      if (id === -1) return null;
      if (id === -2) return null;
      const body = bodies[id];
      if (!body) fail(`${label}.${side} references missing body ${id}`);
      return body;
    };
    const bodyA = resolveBody(base.ba, "ba");
    const bodyB = resolveBody(base.bb, "bb");
    if (type === "lpj") {
      const rawPAX = number(own(raw, "pax", label), `${label}.pax`);
      const rawPAY = number(own(raw, "pay", label), `${label}.pay`);
      const rawPA = number(own(raw, "pa", label), `${label}.pa`);
      const rawPF = number(own(raw, "pf", label), `${label}.pf`);
      const rawPL = number(own(raw, "pl", label), `${label}.pl`);
      const rawPU = number(own(raw, "pu", label), `${label}.pu`);
      const rawPLEN = number(own(raw, "plen", label), `${label}.plen`);
      const rawPMS = number(own(raw, "pms", label), `${label}.pms`);
      return {
        type,
        ba: base.ba,
        bb: base.bb,
        ...optionalString(raw, "n", label) === void 0 ? {} : { n: optionalString(raw, "n", label) },
        pax: authored ? bodyA.p[0] : rawPAX,
        pay: authored ? bodyA.p[1] : rawPAY,
        pa: rawPA,
        pf: authored ? rawPF / (ppm * ppm) : rawPF,
        pl: rawPL,
        pu: rawPU,
        plen: authored ? rawPLEN / ppm : rawPLEN,
        pms: authored ? rawPMS / ppm : rawPMS,
        d: { ...base.common }
      };
    }
    if (type === "lsj") {
      const rawSAX = number(own(raw, "sax", label), `${label}.sax`);
      const rawSAY = number(own(raw, "say", label), `${label}.say`);
      const rawSF = number(own(raw, "sf", label), `${label}.sf`);
      const rawSLEN = number(own(raw, "slen", label), `${label}.slen`);
      return {
        type,
        ba: base.ba,
        bb: base.bb,
        ...optionalString(raw, "n", label) === void 0 ? {} : { n: optionalString(raw, "n", label) },
        sax: authored ? bodyA.p[0] : rawSAX,
        say: authored ? bodyA.p[1] : rawSAY,
        sf: authored ? rawSF / (ppm * ppm) : rawSF,
        slen: authored ? rawSLEN / ppm : rawSLEN,
        d: { ...base.common }
      };
    }
    const rawAA = point(own(raw, "aa", label), `${label}.aa`);
    const aa = authored ? [rawAA[0] / ppm, rawAA[1] / ppm] : rawAA;
    if (type === "rv") {
      let anchorB;
      let localA = aa;
      if (authored) {
        const worldAnchor = bodyA ? [bodyA.p[0] + aa[0], bodyA.p[1] + aa[1]] : aa;
        localA = bodyA ? rotate(aa[0], aa[1], -bodyA.a) : aa;
        if (bodyB) {
          const relative = [worldAnchor[0] - bodyB.p[0], worldAnchor[1] - bodyB.p[1]];
          anchorB = rotate(relative[0], relative[1], -bodyB.a);
        } else {
          anchorB = worldAnchor;
        }
      } else {
        const rawAB2 = point(own(raw, "ab", label), `${label}.ab`);
        anchorB = rawAB2;
      }
      const d2 = base.d;
      let lower = number(own(d2, "la", `${label}.d`), `${label}.d.la`);
      let upper = number(own(d2, "ua", `${label}.d`), `${label}.d.ua`);
      let speed = number(own(d2, "ms", `${label}.d`), `${label}.d.ms`);
      if (authored) {
        lower = -lower;
        upper = -upper;
        speed = -speed;
        if (lower > upper) [lower, upper] = [upper, lower];
      }
      return {
        type,
        ba: base.ba,
        bb: base.bb,
        aa: localA,
        ab: anchorB,
        ra: authored ? (bodyB?.a ?? 0) - (bodyA?.a ?? 0) : number(Object.prototype.hasOwnProperty.call(raw, "ra") ? own(raw, "ra", label) : 0, `${label}.ra`),
        d: {
          ...base.common,
          el: bool(own(d2, "el", `${label}.d`), `${label}.d.el`),
          la: lower,
          ua: upper,
          em: bool(own(d2, "em", `${label}.d`), `${label}.d.em`),
          ms: speed,
          mmt: number(own(d2, "mmt", `${label}.d`), `${label}.d.mmt`)
        }
      };
    }
    if (type === "p") {
      const rawAB2 = point(own(raw, "ab", label), `${label}.ab`);
      const ab2 = authored ? [rawAB2[0] / ppm, rawAB2[1] / ppm] : rawAB2;
      const rawAxis = point(own(raw, "axa", label), `${label}.axa`);
      let axis = rawAxis;
      if (authored && bodyA) {
        const angle = safeATan2(rawAxis[1], rawAxis[0]) - bodyA.a;
        axis = [1, safeTan(angle)];
      }
      const d2 = base.d;
      const lower = number(own(d2, "lt", `${label}.d`), `${label}.d.lt`);
      const upper = number(own(d2, "ut", `${label}.d`), `${label}.d.ut`);
      const rawForce = number(own(d2, "mmf", `${label}.d`), `${label}.d.mmf`);
      const rawSpeed = number(own(d2, "ms", `${label}.d`), `${label}.d.ms`);
      const rawCS = Object.prototype.hasOwnProperty.call(raw, "cs") ? integer(own(raw, "cs", label), `${label}.cs`) : 0;
      if (rawCS !== 0 && rawCS !== 1 && rawCS !== 2) fail(`${label}.cs must be 0, 1 or 2`);
      return {
        type,
        ba: base.ba,
        bb: base.bb,
        aa,
        ab: ab2,
        axa: axis,
        ...optionalString(raw, "n", label) === void 0 ? {} : { n: optionalString(raw, "n", label) },
        ra: authored ? (bodyB?.a ?? 0) - (bodyA?.a ?? 0) : number(Object.prototype.hasOwnProperty.call(raw, "ra") ? own(raw, "ra", label) : 0, `${label}.ra`),
        cs: authored ? 0 : rawCS,
        d: {
          ...base.common,
          el: bool(own(d2, "el", `${label}.d`), `${label}.d.el`),
          lt: authored ? lower / ppm : lower,
          ut: authored ? upper / ppm : upper,
          em: bool(own(d2, "em", `${label}.d`), `${label}.d.em`),
          ms: authored ? rawSpeed / ppm * 12 : rawSpeed,
          mmf: authored ? rawForce / (ppm * ppm * ppm) * 17280 : rawForce,
          cd: bool(Object.prototype.hasOwnProperty.call(d2, "cd") ? own(d2, "cd", `${label}.d`) : false, `${label}.d.cd`)
        }
      };
    }
    const rawAB = point(own(raw, "ab", label), `${label}.ab`);
    const ab = authored ? [rawAB[0] / ppm, rawAB[1] / ppm] : rawAB;
    const d = base.d;
    const rawFrequency = number(own(d, "fh", `${label}.d`), `${label}.d.fh`);
    let length;
    let frequency;
    if (authored) {
      const groundAB = base.bb === -1 ? [ab[0] + 365 / ppm, ab[1] + 250 / ppm] : ab;
      const rotatedA = rotate(aa[0], aa[1], bodyA?.a ?? 0);
      const rotatedB = rotate(groundAB[0], groundAB[1], bodyB?.a ?? 0);
      const aWorld = [(bodyA?.p[0] ?? 0) + rotatedA[0], (bodyA?.p[1] ?? 0) + rotatedA[1]];
      const bWorld = [(bodyB?.p[0] ?? 0) + rotatedB[0], (bodyB?.p[1] ?? 0) + rotatedB[1]];
      const dx = aWorld[0] - bWorld[0];
      const dy = aWorld[1] - bWorld[1];
      length = Math.sqrt(dx * dx + dy * dy);
      if (length === 0) length = 0.01;
      frequency = rawFrequency === 0 ? 1e4 : 1 / rawFrequency;
    } else {
      length = number(own(raw, "len", label), `${label}.len`);
      frequency = rawFrequency;
    }
    return {
      type,
      ba: base.ba,
      bb: base.bb,
      aa,
      ab: base.bb === -1 && authored ? [ab[0] + 365 / ppm, ab[1] + 250 / ppm] : ab,
      len: length,
      d: {
        ...base.common,
        fh: frequency,
        dr: number(own(d, "dr", `${label}.d`), `${label}.d.dr`)
      }
    };
  }
  function clonePhysics(physics) {
    const copySlots = (values, copy) => {
      const result = new Array(values.length);
      for (let index = 0; index < values.length; index++) {
        if (!Object.prototype.hasOwnProperty.call(values, String(index))) continue;
        const value = values[index];
        result[index] = value == null ? value : copy(value);
      }
      return result;
    };
    return {
      ppm: physics.ppm,
      ...physics.ftu === void 0 ? {} : { ftu: physics.ftu },
      shapes: copySlots(
        physics.shapes,
        (shape) => ({
          ...shape,
          c: [...shape.c],
          ...shape.type === "po" ? { v: shape.v.map((v) => [...v]) } : {}
        })
      ),
      fixtures: copySlots(physics.fixtures, (fixture) => ({ ...fixture })),
      bodies: copySlots(physics.bodies, (body) => ({
        ...body,
        s: { ...body.s },
        p: [...body.p],
        lv: [...body.lv],
        cf: { ...body.cf },
        fz: { ...body.fz },
        fx: [...body.fx]
      })),
      joints: copySlots(
        physics.joints,
        (joint) => ({
          ...joint,
          d: { ...joint.d },
          ...joint.type === "rv" || joint.type === "p" || joint.type === "d" ? {
            aa: [...joint.aa],
            ab: [...joint.ab]
          } : {},
          ...joint.type === "p" ? { axa: [...joint.axa] } : {}
        })
      ),
      bro: [...physics.bro],
      ss: physics.ss.map((entry) => [entry[0], entry[1]])
    };
  }
  function cloneNativeMapPhysics(physics) {
    return clonePhysics(physics);
  }
  function normalizeNativeMap(source, options = {}) {
    const authored = options.authored !== false;
    const root = record(source, "map");
    const rawPhysics = record(own(root, "physics", "map"), "map.physics");
    const rawPPM = own(rawPhysics, "ppm", "map.physics");
    const suppliedPPM = number(rawPPM, "map.physics.ppm");
    const ppm = suppliedPPM >= 2 && suppliedPPM <= 300 ? suppliedPPM : 15;
    const shapes = slots(
      own(rawPhysics, "shapes", "map.physics"),
      "physics.shapes",
      (value, index) => normalizeShape(value, index, ppm, authored)
    );
    const fixtures = slots(own(rawPhysics, "fixtures", "map.physics"), "physics.fixtures", normalizeFixture);
    const bodies = slots(
      own(rawPhysics, "bodies", "map.physics"),
      "physics.bodies",
      (value, index) => normalizeBody(value, index, ppm, authored)
    );
    const joints = slots(
      Object.prototype.hasOwnProperty.call(rawPhysics, "joints") ? own(rawPhysics, "joints", "map.physics") : [],
      "physics.joints",
      (value, index) => normalizeJoint(value, index, bodies, ppm, authored)
    );
    for (let bodyIndex = 0; bodyIndex < bodies.length; bodyIndex++) {
      const body = bodies[bodyIndex];
      if (!body) continue;
      for (const fixtureIndex of body.fx) {
        const fixture = fixtures[fixtureIndex];
        if (!fixture) fail(`physics.bodies[${bodyIndex}].fx references missing fixture ${fixtureIndex}`);
        if (!shapes[fixture.sh]) fail(`physics.fixtures[${fixtureIndex}].sh references missing shape ${fixture.sh}`);
      }
    }
    for (let fixtureIndex = 0; fixtureIndex < fixtures.length; fixtureIndex++) {
      const fixture = fixtures[fixtureIndex];
      if (fixture && !shapes[fixture.sh])
        fail(`physics.fixtures[${fixtureIndex}].sh references missing shape ${fixture.sh}`);
    }
    for (let jointIndex = 0; jointIndex < joints.length; jointIndex++) {
      const joint = joints[jointIndex];
      if (!joint) continue;
      if (joint.ba === -2 || joint.bb === -2) {
        if (!authored) fail(`physics.joints[${jointIndex}] has an unresolved deleted body reference`);
        joints[jointIndex] = null;
        continue;
      }
      if (joint.ba < -1 || joint.bb < -1 || joint.ba >= 0 && !bodies[joint.ba] || joint.bb >= 0 && !bodies[joint.bb]) {
        fail(`physics.joints[${jointIndex}] references a missing body`);
      }
      if (joint.ba === -1 && joint.bb === -1) fail(`physics.joints[${jointIndex}] cannot connect ground to itself`);
    }
    const rawBRO = Object.prototype.hasOwnProperty.call(rawPhysics, "bro") ? own(rawPhysics, "bro", "map.physics") : [];
    if (!Array.isArray(rawBRO)) fail("map.physics.bro must be an array");
    const bro = rawBRO.map((value, index) => {
      const bodyIndex = integer(value, `map.physics.bro[${index}]`);
      if (bodyIndex < 0 || !bodies[bodyIndex]) fail(`map.physics.bro[${index}] references a missing body`);
      return bodyIndex;
    });
    const rawSS = Object.prototype.hasOwnProperty.call(rawPhysics, "ss") ? own(rawPhysics, "ss", "map.physics") : [];
    if (!Array.isArray(rawSS)) fail("map.physics.ss must be an array");
    const seenShrink = /* @__PURE__ */ new Set();
    const ss = rawSS.map((value, index) => {
      const pair = point(value, `map.physics.ss[${index}]`);
      const shapeIndex = integer(pair[0], `map.physics.ss[${index}][0]`);
      const size = number(pair[1], `map.physics.ss[${index}][1]`);
      const shape = shapes[shapeIndex];
      if (!shape || shape.type !== "bx" && shape.type !== "ci" || !shape.sk)
        fail(`map.physics.ss[${index}] references a non-shrinking shape`);
      if (size <= 0) fail(`map.physics.ss[${index}][1] must be positive`);
      if (seenShrink.has(shapeIndex)) fail(`map.physics.ss contains duplicate shape ${shapeIndex}`);
      seenShrink.add(shapeIndex);
      return [shapeIndex, size];
    });
    return clonePhysics({
      ppm,
      ...Object.prototype.hasOwnProperty.call(rawPhysics, "ftu") ? { ftu: integer(own(rawPhysics, "ftu", "map.physics"), "map.physics.ftu") } : Object.prototype.hasOwnProperty.call(root, "ftu") ? { ftu: integer(own(root, "ftu", "map"), "map.ftu") } : {},
      shapes,
      fixtures,
      bodies,
      joints,
      bro,
      ss
    });
  }

  // src/core/native-world.ts
  function invalid2(reason) {
    throw new Error(`Invalid native world input: ${reason}`);
  }
  function nativeShapeExtent(shape, shapeIndex, shrink) {
    if (shape.type === "po") return void 0;
    let extent = shape.type === "bx" ? shape.w : shape.r;
    if (shape.sk) {
      for (const entry of shrink) {
        if (entry[0] === shapeIndex) {
          extent = entry[1];
          break;
        }
      }
    }
    return extent;
  }
  function shrunkExtent(shape, shapeIndex, physics) {
    if (shape.type === "po") return void 0;
    return nativeShapeExtent(shape, shapeIndex, physics.ss);
  }
  function createNativeWorld() {
    const B = createBackend();
    const Vec2 = B.Common.Math.b2Vec2;
    const Body = B.Dynamics.b2Body;
    const BodyDef = B.Dynamics.b2BodyDef;
    const FixtureDef = B.Dynamics.b2FixtureDef;
    const CircleShape = B.Collision.Shapes.b2CircleShape;
    const PolygonShape = B.Collision.Shapes.b2PolygonShape;
    const RevoluteJointDef = B.Dynamics.Joints.b2RevoluteJointDef;
    const PrismaticJointDef = B.Dynamics.Joints.b2PrismaticJointDef;
    const DistanceJointDef = B.Dynamics.Joints.b2DistanceJointDef;
    let world = new B.Dynamics.b2World(new Vec2(0, 20));
    world.SetWarmStarting(false);
    let disposed = false;
    function buildShapes(physics) {
      const shapes = Array.from({ length: physics.shapes.length });
      for (let index = 0; index < physics.shapes.length; index++) {
        const shape = physics.shapes[index];
        if (!shape) continue;
        if (shape.type === "bx") {
          const polygon = new PolygonShape();
          const halfWidth = shrunkExtent(shape, index, physics) / 2;
          const halfHeight = shape.h / 2;
          const cos = safeCos(shape.a);
          const sin = safeSin(shape.a);
          const vertices = [
            [halfWidth, -halfHeight],
            [halfWidth, halfHeight],
            [-halfWidth, halfHeight],
            [-halfWidth, -halfHeight]
          ].map(([x, y]) => new Vec2(cos * x - sin * y + shape.c[0], sin * x + cos * y + shape.c[1]));
          polygon.SetAsArray(vertices);
          polygon.arrayID = index;
          shapes[index] = polygon;
        } else if (shape.type === "ci") {
          const circle = new CircleShape();
          circle.SetRadius(shrunkExtent(shape, index, physics));
          circle.SetLocalPosition(new Vec2(shape.c[0], shape.c[1]));
          circle.arrayID = index;
          shapes[index] = circle;
        } else {
          if (shape.v.length >= 3) {
            const polygon = new PolygonShape();
            polygon.SetAsArray(shape.v.map(([x, y]) => new Vec2(x, y)));
            polygon.arrayID = index;
            shapes[index] = polygon;
          } else {
            const circle = new CircleShape();
            circle.SetRadius(2);
            circle.arrayID = index;
            shapes[index] = circle;
          }
        }
      }
      return shapes;
    }
    function bodyType(body, physics) {
      if (body.s.type === "s") return Body.b2_staticBody;
      const hasPhysics = body.fx.some((fixture) => physics.fixtures[fixture]?.np === false);
      if (!hasPhysics) return Body.b2_staticBody;
      return body.s.type === "d" ? Body.b2_dynamicBody : Body.b2_kinematicBody;
    }
    function buildBodies(physics, shapes, applyConstantForce, fixtures, bodies) {
      for (let index = 0; index < physics.bodies.length; index++) {
        const state = physics.bodies[index];
        if (!state) continue;
        const definition = new BodyDef();
        definition.type = bodyType(state, physics);
        definition.position.Set(state.p[0], state.p[1]);
        definition.angle = state.a;
        definition.linearVelocity.Set(state.lv[0], state.lv[1]);
        definition.angularVelocity = state.av;
        definition.linearDamping = state.s.ld;
        definition.angularDamping = state.s.ad;
        definition.fixedRotation = state.s.fr && !physics.joints.some((joint) => joint && (joint.ba === index || joint.bb === index));
        definition.bullet = state.s.bu;
        definition.userData = { type: "phys", arrayID: index };
        const body = world.CreateBody(definition);
        bodies[index] = body;
        for (const fixtureIndex of state.fx) {
          const fixtureState = physics.fixtures[fixtureIndex];
          if (!fixtureState) invalid2(`body ${index} references missing fixture ${fixtureIndex}`);
          if (fixtureState.np) continue;
          const shape = shapes[fixtureState.sh];
          if (!shape) invalid2(`fixture ${fixtureIndex} references missing shape ${fixtureState.sh}`);
          const fixture = new FixtureDef();
          const baseFriction = fixtureState.fr !== null ? fixtureState.fr : state.s.fric;
          const negative = fixtureState.fp !== null ? fixtureState.fp : state.s.fricp;
          fixture.friction = negative ? -baseFriction : baseFriction;
          fixture.restitution = fixtureState.re !== null ? fixtureState.re : state.s.re;
          fixture.density = fixtureState.de !== null ? fixtureState.de : state.s.de;
          if (fixture.density <= 0) fixture.density = 1e-4;
          fixture.isSensor = false;
          fixture.filter.categoryBits = Math.pow(2, state.s.f_c) * 2;
          fixture.filter.maskBits = 65535;
          if (state.s.f_p === false) fixture.filter.maskBits -= 1;
          if (state.s.f_1 === false) fixture.filter.maskBits -= 4;
          if (state.s.f_2 === false) fixture.filter.maskBits -= 8;
          if (state.s.f_3 === false) fixture.filter.maskBits -= 16;
          if (state.s.f_4 === false) fixture.filter.maskBits -= 32;
          fixture.filter.groupIndex = 0;
          fixture.userData = {
            arrayID: fixtureIndex,
            color: fixtureState.f,
            death: fixtureState.d,
            noPhysics: fixtureState.np,
            noGrapple: fixtureState.ng,
            innerGrapple: fixtureState.ig
          };
          fixture.shape = shape;
          fixtures[fixtureIndex] = body.CreateFixture(fixture);
        }
        body.SetLinearVelocity(new Vec2(state.lv[0], state.lv[1]));
        if (applyConstantForce) {
          const force = state.cf;
          if (force.x !== 0 || force.y !== 0) {
            let vector = new Vec2(force.x, force.y);
            if (force.w === false) vector = body.GetWorldVector(vector);
            body.GetLinearVelocity().x += vector.x;
            body.GetLinearVelocity().y += vector.y;
          }
          if (force.ct !== 0) body.SetAngularVelocity(body.GetAngularVelocity() + force.ct);
        }
      }
      return bodies;
    }
    function createJoint(joint, bodies, ground) {
      const bodyA = joint.ba === -1 ? ground : bodies[joint.ba];
      const bodyB = joint.bb === -1 ? ground : bodies[joint.bb];
      if (!bodyA || !bodyB) invalid2("joint references a missing body");
      if (joint.type === "rv") {
        const definition2 = new RevoluteJointDef();
        definition2.bodyA = bodyA;
        definition2.bodyB = bodyB;
        definition2.localAnchorA.Set(joint.aa[0], joint.aa[1]);
        definition2.localAnchorB.Set(joint.ab[0], joint.ab[1]);
        definition2.enableLimit = joint.d.el;
        definition2.lowerAngle = joint.d.la;
        definition2.upperAngle = joint.d.ua;
        definition2.enableMotor = joint.d.em;
        definition2.motorSpeed = joint.d.ms;
        definition2.maxMotorTorque = joint.d.mmt;
        definition2.collideConnected = joint.d.cc === true;
        return world.CreateJoint(definition2);
      }
      if (joint.type === "p") {
        const definition2 = new PrismaticJointDef();
        definition2.bodyA = bodyA;
        definition2.bodyB = bodyB;
        definition2.localAnchorA.Set(joint.aa[0], joint.aa[1]);
        definition2.localAnchorB.Set(joint.ab[0], joint.ab[1]);
        definition2.localAxisA.Set(joint.axa[0], joint.axa[1]);
        definition2.referenceAngle = 0;
        definition2.enableLimit = joint.d.el;
        definition2.lowerTranslation = joint.d.lt;
        definition2.upperTranslation = joint.d.ut;
        definition2.enableMotor = joint.d.em;
        definition2.motorSpeed = joint.d.ms;
        definition2.maxMotorForce = joint.d.mmf;
        definition2.collideConnected = joint.d.cc === true;
        const handle = world.CreateJoint(definition2);
        const data = { changeSide: joint.cs };
        if (joint.d.cd && joint.d.el) {
          const translation = handle.GetJointTranslation();
          if ((joint.cs === 0 || joint.cs === 1) && translation > 0 && translation / joint.d.ut > 0.99) {
            handle.SetMotorSpeed(-handle.GetMotorSpeed());
            data.changeSide = 2;
          } else if ((joint.cs === 0 || joint.cs === 2) && translation < 0 && translation / joint.d.lt > 0.99) {
            handle.SetMotorSpeed(-handle.GetMotorSpeed());
            data.changeSide = 1;
          }
        }
        handle.SetUserData(data);
        return handle;
      }
      if (joint.type === "lpj") {
        const definition2 = new PrismaticJointDef();
        definition2.bodyA = bodyA;
        definition2.bodyB = bodyB;
        definition2.localAnchorA.Set(0, 0);
        definition2.localAnchorB.Set(joint.pax, joint.pay);
        definition2.referenceAngle = -bodyA.GetAngle();
        definition2.upperTranslation = joint.plen;
        definition2.lowerTranslation = -joint.plen;
        definition2.enableLimit = true;
        const jointAngle = joint.pa - bodyA.GetAngle();
        const axisX = safeCos(jointAngle);
        const axisY = safeSin(jointAngle);
        definition2.localAxisA.Set(axisX, axisY);
        definition2.enableMotor = true;
        definition2.maxMotorForce = joint.pf;
        definition2.motorSpeed = joint.pms;
        const xModifier = joint.pax + safeCos(joint.pa) * -joint.plen;
        const yModifier = joint.pay + safeSin(joint.pa) * -joint.plen;
        const jointPos = bodyA.GetPosition().Copy();
        jointPos.Subtract(new Vec2(xModifier, yModifier));
        const jointPosLength = jointPos.Length();
        let chk = jointPosLength / (joint.plen * 2);
        chk -= 0.5;
        chk *= 2;
        if (joint.pms < 0 && chk > 0.99 || joint.pms > 0 && chk < -0.99) {
          definition2.motorSpeed = -definition2.motorSpeed;
          bodyA.SetLinearVelocity(new Vec2(0, 0));
        }
        return world.CreateJoint(definition2);
      }
      if (joint.type === "lsj") {
        const definition2 = new PrismaticJointDef();
        definition2.bodyA = bodyA;
        definition2.bodyB = bodyB;
        definition2.localAnchorA.Set(0, 0);
        definition2.localAnchorB.Set(joint.sax, joint.say);
        definition2.referenceAngle = -bodyA.GetAngle();
        definition2.upperTranslation = joint.slen;
        definition2.lowerTranslation = -joint.slen;
        definition2.enableLimit = false;
        definition2.localAxisA.Set(0, 1);
        definition2.enableMotor = true;
        definition2.maxMotorForce = joint.sf;
        definition2.motorSpeed = 300;
        const angle = bodyA.GetAngle() - Math.PI / 2;
        const anchorX = joint.sax + safeCos(angle) * -joint.slen;
        const anchorY = joint.say + safeSin(angle) * -joint.slen;
        const jointPos = bodyA.GetPosition().Copy();
        jointPos.Subtract(new Vec2(anchorX, anchorY));
        let length = jointPos.Length();
        let atanAngle = safeATan2(jointPos.y, jointPos.x) - bodyA.GetAngle();
        atanAngle = atanAngle % (2 * Math.PI);
        if (atanAngle < 0 && atanAngle >= -Math.PI || atanAngle > Math.PI) {
        } else {
          length = -length;
        }
        let motorForceModifier = length / (joint.slen * 2);
        motorForceModifier -= 0.5;
        motorForceModifier *= 2;
        definition2.maxMotorForce = joint.sf * Math.abs(motorForceModifier);
        if (motorForceModifier > 0) {
          definition2.motorSpeed = -300;
        }
        return world.CreateJoint(definition2);
      }
      const definition = new DistanceJointDef();
      definition.bodyA = bodyA;
      definition.bodyB = bodyB;
      definition.localAnchorA.Set(joint.aa[0], joint.aa[1]);
      definition.localAnchorB.Set(joint.ab[0], joint.ab[1]);
      definition.length = joint.len;
      definition.frequencyHz = joint.d.fh;
      definition.dampingRatio = joint.d.dr;
      definition.collideConnected = joint.d.cc === true;
      return world.CreateJoint(definition);
    }
    function readOptions3(options, physics) {
      if (options === null || typeof options !== "object" || Array.isArray(options)) invalid2("options must be an object");
      for (const key of Reflect.ownKeys(options)) {
        if (typeof key !== "string" || !["simulate", "quality", "deltaMs", "stepScale"].includes(key))
          invalid2(`unsupported option ${String(key)}`);
      }
      const simulate = options.simulate ?? physics.ftu === -1;
      const quality = options.quality ?? 1;
      const deltaMs = options.deltaMs ?? 30;
      const stepScale = options.stepScale ?? 1;
      if (typeof simulate !== "boolean") invalid2("simulate must be boolean");
      if (quality !== 1 && quality !== 2) invalid2("quality must be 1 or 2");
      if (!Number.isFinite(deltaMs) || deltaMs === 0) invalid2("deltaMs must be finite and nonzero");
      if (!Number.isSafeInteger(stepScale) || stepScale < 1 || stepScale > 120)
        invalid2("stepScale must be an integer in [1, 120]");
      return { simulate, quality, deltaMs, stepScale };
    }
    function step(rawPhysics, rawOptions = {}, composition = {}) {
      if (disposed) throw new Error("Native world instance has been disposed");
      const physics = normalizeNativeMap(
        { physics: rawPhysics, ...rawPhysics.ftu === void 0 ? {} : { ftu: rawPhysics.ftu } },
        { authored: false }
      );
      const options = readOptions3(rawOptions, physics);
      if (composition === null || typeof composition !== "object" || Array.isArray(composition))
        invalid2("composition must be an object");
      for (const key of Reflect.ownKeys(composition)) {
        if (typeof key !== "string" || !["build", "afterMap", "buildProjectiles", "beforeStep", "extract", "afterExtract"].includes(key))
          invalid2(`unsupported composition callback ${String(key)}`);
      }
      for (const callback of [
        composition.build,
        composition.afterMap,
        composition.buildProjectiles,
        composition.beforeStep,
        composition.extract,
        composition.afterExtract
      ]) {
        if (callback !== void 0 && typeof callback !== "function") invalid2("composition callbacks must be functions");
      }
      const applyConstantForce = physics.ftu === -1;
      const output = cloneNativeMapPhysics(physics);
      if (output.ftu !== void 0 && output.ftu > -1) output.ftu -= 1;
      output.ss = [];
      if (physics.ftu !== void 0 && physics.ftu <= 0) {
        for (let index = 0; index < physics.shapes.length; index++) {
          const shape = physics.shapes[index];
          if (!shape || !shape.sk || shape.type === "po") continue;
          const current = shrunkExtent(shape, index, physics);
          if (shape.type === "bx") output.ss.push([index, Math.max(1, current - 0.03)]);
          else output.ss.push([index, Math.max(0.5, current - 0.015)]);
        }
      }
      world.novakReset();
      if (world.GetGravity().y !== 20) world.SetGravity(new Vec2(0, 20));
      world.SetContactListener(new B.Dynamics.b2ContactListener());
      const ground = world.GetGroundBody();
      ground.SetUserData({ arrayID: -1 });
      const shapes = buildShapes(physics);
      const fixtures = new Array(physics.fixtures.length);
      const bodies = new Array(physics.bodies.length);
      const joints = new Array(physics.joints.length);
      const context = {
        world,
        backend: B,
        ground,
        bodies,
        fixtures,
        shapes,
        joints,
        physics,
        options
      };
      const carrier = composition.build?.(context);
      buildBodies(physics, shapes, applyConstantForce, fixtures, bodies);
      for (let index = 0; index < physics.joints.length; index++) {
        const joint = physics.joints[index];
        if (joint) joints[index] = createJoint(joint, bodies, ground);
      }
      composition.afterMap?.(context, carrier);
      composition.buildProjectiles?.(context, carrier);
      composition.beforeStep?.(context, carrier);
      if (options.simulate) {
        const velocityIterations = options.quality === 2 ? 15 : 2;
        const positionIterations = options.quality === 2 ? 15 : 6;
        const dt = 1 / (options.deltaMs * options.stepScale);
        for (let index = 0; index < options.stepScale; index++) world.Step(dt, velocityIterations, positionIterations);
      }
      world.ClearForces();
      for (let index = 0; index < bodies.length; index++) {
        const body = bodies[index];
        if (!body) continue;
        const state = output.bodies[index];
        const position = body.GetPosition();
        const velocity = body.GetLinearVelocity();
        state.p = [position.x, position.y];
        state.a = body.GetAngle();
        state.av = body.GetAngularVelocity();
        state.lv = [velocity.x, velocity.y];
      }
      for (let index = 0; index < physics.joints.length; index++) {
        const joint = output.joints[index];
        const handle = joints[index];
        if (!joint || !handle) continue;
        if (joint.type === "p") {
          joint.cs = handle.GetUserData().changeSide;
          joint.d.ms = handle.GetMotorSpeed();
        }
        if (joint.type === "lpj") {
          joint.pms = handle.GetMotorSpeed();
        }
        if (joint.d.bf > 0 && handle.GetReactionForce(1 / options.deltaMs).Length() > joint.d.bf) {
          output.joints[index] = null;
        }
      }
      composition.extract?.(context, carrier);
      composition.afterExtract?.(context, carrier, output);
      while (world.GetBodyList()) world.DestroyBody(world.GetBodyList());
      while (world.GetJointList()) world.DestroyJoint(world.GetJointList());
      return output;
    }
    return {
      step,
      stepWith(physics, options = {}, composition) {
        return step(physics, options, composition);
      },
      stepAuthored(map, options = {}) {
        if (disposed) throw new Error("Native world instance has been disposed");
        return step(normalizeNativeMap(map, { authored: true }), options);
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        world.novakReset();
        world = null;
      }
    };
  }

  // src/core/native-classic-world.ts
  var DISC_FIELDS = /* @__PURE__ */ new Set([
    "id",
    "x",
    "y",
    "xv",
    "yv",
    "angle",
    "angularVelocity",
    "radius",
    "energy",
    "heavy",
    "alive",
    "lhid",
    "lht",
    "sx",
    "sy",
    "sxv",
    "syv",
    "ni",
    "ds",
    "da",
    "vt",
    "swing"
  ]);
  var OPTION_FIELDS = /* @__PURE__ */ new Set([
    "simulate",
    "quality",
    "deltaMs",
    "stepScale",
    "fly",
    "noCollision",
    "balances",
    "teams",
    "teamCollision",
    "mode",
    "respawn",
    "radialBounds",
    "knownPlayerIds"
  ]);
  var CANONICAL_DECIMAL_ID2 = /^(?:0|[1-9][0-9]*)$/;
  var INPUT_LEFT2 = 1;
  var INPUT_RIGHT2 = 2;
  var INPUT_UP2 = 4;
  var INPUT_DOWN2 = 8;
  var INPUT_HEAVY2 = 16;
  var INPUT_SECONDARY2 = 32;
  var ARROW_SPEED_BASE2 = 15;
  var ARROW_SPAWN_OFFSET = 1;
  var ARROW_MIN_ANGLE_SPEED2 = 4;
  var ARROW_LIFETIME2 = 150;
  var ARROW_HALF_WIDTH2 = 0.5;
  var ARROW_HALF_HEIGHT2 = 0.25;
  var ARROW_DENSITY2 = 2.5;
  var ARROW_FRICTION2 = 0.5;
  var ARROW_RESTITUTION2 = 1;
  var ARROW_FIRE_ENERGY2 = 500;
  var ARROW_ENERGY_RECHARGE = 8;
  var PROJECTILE_FIELDS2 = /* @__PURE__ */ new Set(["x", "y", "xv", "yv", "a", "av", "fte", "did", "shid", "type", "team", "shootTeam"]);
  function wrapDegrees2(value) {
    return (value % 360 + 360) % 360;
  }
  function invalid3(reason) {
    throw new Error(`Invalid native Classic world input: ${reason}`);
  }
  function record2(value, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) invalid3(`${label} must be a plain object`);
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) invalid3(`${label} must be a plain object`);
    if (Object.getOwnPropertySymbols(value).length > 0) invalid3(`${label} must not contain symbol fields`);
    return value;
  }
  function own2(value, key, label) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === void 0 || !("value" in descriptor)) invalid3(`${label}.${key} must be an own data property`);
    return descriptor.value;
  }
  function has(value, key) {
    return Object.prototype.hasOwnProperty.call(value, key);
  }
  function fields(value, allowed, label) {
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !allowed.has(key)) invalid3(`${label} has unsupported field ${String(key)}`);
    }
  }
  function finite2(value, label) {
    if (typeof value !== "number" || !Number.isFinite(value)) invalid3(`${label} must be finite`);
    return value;
  }
  function integer2(value, label) {
    if (!Number.isSafeInteger(value)) invalid3(`${label} must be a safe integer`);
    return value;
  }
  function boolean(value, label) {
    if (typeof value !== "boolean") invalid3(`${label} must be boolean`);
    return value;
  }
  function nonNegativeInteger2(value, label) {
    const result = integer2(value, label);
    if (result < 0) invalid3(`${label} must be nonnegative`);
    return result;
  }
  function optionalNumber(raw, key, fallback, label) {
    return has(raw, key) ? finite2(own2(raw, key, label), `${label}.${key}`) : fallback;
  }
  function readDiscs2(value, knownPlayerIds = [], mode = "b") {
    if (!Array.isArray(value)) invalid3("discs must be an array");
    const seen = /* @__PURE__ */ new Set();
    const discs = new Array(value.length);
    for (let index = 0; index < value.length; index++) {
      const entryDescriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (entryDescriptor === void 0) continue;
      if (!("value" in entryDescriptor)) invalid3(`discs[${index}] must be an own data property`);
      const entry = entryDescriptor.value;
      if (entry === void 0 || entry === null) continue;
      const label = `discs[${index}]`;
      const raw = record2(entry, label);
      fields(raw, DISC_FIELDS, label);
      const id = nonNegativeInteger2(own2(raw, "id", label), `${label}.id`);
      if (id !== index) invalid3(`${label}.id must equal its native sparse disc-table index ${index}`);
      if (seen.has(id)) invalid3(`duplicate disc id ${id}`);
      seen.add(id);
      const radius = finite2(own2(raw, "radius", label), `${label}.radius`);
      if (radius <= 0) invalid3(`${label}.radius must be positive`);
      const alive = boolean(own2(raw, "alive", label), `${label}.alive`);
      if (!alive) invalid3(`${label}.alive=false must be represented by an omitted native disc-table entry`);
      const lht = integer2(own2(raw, "lht", label), `${label}.lht`);
      if (lht < 0 || lht > 120) invalid3(`${label}.lht must be in [0, 120]`);
      const ds = has(raw, "ds") ? integer2(own2(raw, "ds", label), `${label}.ds`) : 0;
      const da = optionalNumber(raw, "da", 270, label);
      const vt = has(raw, "vt") ? integer2(own2(raw, "vt", label), `${label}.vt`) : 0;
      if (ds < 0 || ds > 100 || da < 0 || da >= 360 || vt < 0 || vt > 6)
        invalid3(`${label} has invalid native mode state`);
      if (ds !== 0 && mode !== "ar" && mode !== "ard" || vt !== 0) invalid3(`${label} has non-Classic draw/VTOL state`);
      const rawSwing = has(raw, "swing") ? own2(raw, "swing", label) : void 0;
      let swing;
      if (rawSwing !== void 0) {
        const swingRecord = record2(rawSwing, `${label}.swing`);
        fields(swingRecord, /* @__PURE__ */ new Set(["b", "p", "l"]), `${label}.swing`);
        const swingB = nonNegativeInteger2(own2(swingRecord, "b", `${label}.swing`), `${label}.swing.b`);
        const swingP = own2(swingRecord, "p", `${label}.swing`);
        if (!Array.isArray(swingP) || swingP.length !== 2) invalid3(`${label}.swing.p must contain two numbers`);
        const swingL = finite2(own2(swingRecord, "l", `${label}.swing`), `${label}.swing.l`);
        if (swingL < 0) invalid3(`${label}.swing.l must be nonnegative`);
        swing = {
          b: swingB,
          p: [finite2(swingP[0], `${label}.swing.p[0]`), finite2(swingP[1], `${label}.swing.p[1]`)],
          l: swingL
        };
      }
      const x = finite2(own2(raw, "x", label), `${label}.x`);
      const y = finite2(own2(raw, "y", label), `${label}.y`);
      const xv = finite2(own2(raw, "xv", label), `${label}.xv`);
      const yv = finite2(own2(raw, "yv", label), `${label}.yv`);
      const ni = has(raw, "ni") ? boolean(own2(raw, "ni", label), `${label}.ni`) : false;
      discs[index] = {
        id,
        x,
        y,
        xv,
        yv,
        angle: finite2(own2(raw, "angle", label), `${label}.angle`),
        angularVelocity: finite2(own2(raw, "angularVelocity", label), `${label}.angularVelocity`),
        radius,
        energy: finite2(own2(raw, "energy", label), `${label}.energy`),
        heavy: boolean(own2(raw, "heavy", label), `${label}.heavy`),
        alive,
        lhid: integer2(own2(raw, "lhid", label), `${label}.lhid`),
        lht,
        sx: optionalNumber(raw, "sx", x, label),
        sy: optionalNumber(raw, "sy", y, label),
        sxv: optionalNumber(raw, "sxv", xv, label),
        syv: optionalNumber(raw, "syv", yv, label),
        ni,
        ds,
        da,
        vt,
        ...swing === void 0 ? {} : { swing }
      };
    }
    for (const disc of discs) {
      if (!disc) continue;
      if (disc.lhid !== -1 && (!seen.has(disc.lhid) && !knownPlayerIds.includes(disc.lhid) || disc.lhid === disc.id)) {
        invalid3(`disc ${disc.id}.lhid must be -1 or another player known at round entry`);
      }
    }
    return discs;
  }
  function readNumericArray(value, label, balances) {
    if (!Array.isArray(value)) invalid3(`${label} must be an array`);
    const output = [];
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (descriptor === void 0) {
        if (balances) output[index] = 0;
        continue;
      }
      if (!("value" in descriptor)) invalid3(`${label}[${index}] must be an own data property`);
      const entry = integer2(descriptor.value, `${label}[${index}]`);
      if (balances && (entry < -100 || entry > 100)) invalid3(`${label}[${index}] must be in [-100, 100]`);
      output[index] = entry;
    }
    return output;
  }
  function readOptions2(value) {
    const raw = value === void 0 ? {} : record2(value, "options");
    fields(raw, OPTION_FIELDS, "options");
    const rawMode = has(raw, "mode") ? own2(raw, "mode", "options") : "b";
    if (rawMode !== "b" && rawMode !== "sp" && rawMode !== "bs" && rawMode !== "ar" && rawMode !== "ard")
      invalid3("only Classic mode b, Arrow modes ar/ard, Grapple mode sp and Simple mode bs are supported");
    const quality = has(raw, "quality") ? own2(raw, "quality", "options") : 1;
    if (quality !== 1 && quality !== 2) invalid3("options.quality must be 1 or 2");
    const deltaMs = optionalNumber(raw, "deltaMs", 30, "options");
    if (deltaMs === 0) invalid3("options.deltaMs must be nonzero");
    const stepScale = has(raw, "stepScale") ? integer2(own2(raw, "stepScale", "options"), "options.stepScale") : 1;
    if (stepScale < 1 || stepScale > 120) invalid3("options.stepScale must be in [1, 120]");
    return {
      simulate: has(raw, "simulate") ? boolean(own2(raw, "simulate", "options"), "options.simulate") : void 0,
      quality,
      deltaMs,
      stepScale,
      fly: has(raw, "fly") ? boolean(own2(raw, "fly", "options"), "options.fly") : false,
      noCollision: has(raw, "noCollision") ? boolean(own2(raw, "noCollision", "options"), "options.noCollision") : false,
      balances: has(raw, "balances") ? readNumericArray(own2(raw, "balances", "options"), "options.balances", true) : [],
      teams: has(raw, "teams") ? readNumericArray(own2(raw, "teams", "options"), "options.teams", false) : [],
      teamCollision: has(raw, "teamCollision") ? boolean(own2(raw, "teamCollision", "options"), "options.teamCollision") : false,
      respawn: has(raw, "respawn") ? boolean(own2(raw, "respawn", "options"), "options.respawn") : false,
      radialBounds: has(raw, "radialBounds") ? boolean(own2(raw, "radialBounds", "options"), "options.radialBounds") : true,
      knownPlayerIds: has(raw, "knownPlayerIds") ? readNumericArray(own2(raw, "knownPlayerIds", "options"), "options.knownPlayerIds", false) : [],
      mode: rawMode
    };
  }
  function readInputs2(value, discs, mode) {
    const raw = record2(value, "inputs");
    const known = new Set(discs.filter((disc) => disc !== void 0).map((disc) => disc.id));
    const inputs = /* @__PURE__ */ new Map();
    const allowSecondary = mode === "sp" || mode === "ar" || mode === "ard";
    for (const key of Object.getOwnPropertyNames(raw)) {
      if (!CANONICAL_DECIMAL_ID2.test(key)) invalid3(`input key ${JSON.stringify(key)} is not a canonical decimal disc id`);
      const id = Number(key);
      if (!known.has(id)) invalid3(`input for unknown disc ${key}`);
      const bits = integer2(own2(raw, key, "inputs"), `inputs.${key}`);
      if (bits < 0 || bits > 63) invalid3(`inputs.${key} must be in [0, 63]`);
      if ((bits & INPUT_SECONDARY2) !== 0 && !allowSecondary)
        invalid3(`inputs.${key} uses secondary input, which modes b and bs do not support`);
      inputs.set(id, bits);
    }
    for (const disc of discs) if (disc && !inputs.has(disc.id)) invalid3(`missing input for disc ${disc.id}`);
    return inputs;
  }
  function readAuthoredZone(value, index) {
    const label = `frame.authoredCapZones[${index}]`;
    const raw = record2(value, label);
    fields(raw, /* @__PURE__ */ new Set(["ty", "l", "i", "n"]), label);
    const ty = integer2(own2(raw, "ty", label), `${label}.ty`);
    if (ty < 1 || ty > 5) invalid3(`${label}.ty must be in [1, 5]`);
    const l = finite2(own2(raw, "l", label), `${label}.l`);
    if (l < 0) invalid3(`${label}.l must be nonnegative`);
    if (has(raw, "n") && typeof own2(raw, "n", label) !== "string") invalid3(`${label}.n must be a string`);
    return { ty, l, i: integer2(own2(raw, "i", label), `${label}.i`), ...has(raw, "n") ? { n: raw.n } : {} };
  }
  function createNativeClassicCapZones(authored, physics) {
    if (!Array.isArray(authored)) invalid3("authored cap zones must be an array");
    const output = [];
    const seen = /* @__PURE__ */ new Set();
    for (let index = 0; index < authored.length; index++) {
      const zone = readAuthoredZone(authored[index], index);
      if (seen.has(zone.i) || !physics.fixtures[zone.i]) continue;
      seen.add(zone.i);
      output.push({ ty: zone.ty, p: 0, l: zone.l * 30, i: zone.i, o: -1, ot: -1, f: -1 });
    }
    return output;
  }
  function readLiveZones(value, fixtures) {
    if (!Array.isArray(value)) invalid3("frame.capZones must be an array");
    const seen = /* @__PURE__ */ new Set();
    return value.map((entry, index) => {
      const label = `frame.capZones[${index}]`;
      const raw = record2(entry, label);
      fields(raw, /* @__PURE__ */ new Set(["ty", "p", "l", "i", "o", "ot", "f"]), label);
      const ty = integer2(own2(raw, "ty", label), `${label}.ty`);
      if (ty < 1 || ty > 5) invalid3(`${label}.ty must be in [1, 5]`);
      const i = integer2(own2(raw, "i", label), `${label}.i`);
      if (seen.has(i)) invalid3(`${label}.i duplicates fixture ${i}`);
      if (!fixtures[i]) invalid3(`${label}.i references missing fixture ${i}`);
      seen.add(i);
      const p = finite2(own2(raw, "p", label), `${label}.p`);
      const l = finite2(own2(raw, "l", label), `${label}.l`);
      if (p < 0 || l < 0) invalid3(`${label}.p/l must be nonnegative`);
      const f = integer2(own2(raw, "f", label), `${label}.f`);
      if (f < -1 || f > 20) invalid3(`${label}.f must be in [-1, 20]`);
      return {
        ty,
        p,
        l,
        i,
        o: integer2(own2(raw, "o", label), `${label}.o`),
        ot: integer2(own2(raw, "ot", label), `${label}.ot`),
        f
      };
    });
  }
  function readProjectiles2(value, label) {
    if (!Array.isArray(value)) invalid3(`${label} must be an array`);
    return value.map((entry, index) => {
      const item = `${label}[${index}]`;
      if (entry === void 0) return void 0;
      const raw = record2(entry, item);
      fields(raw, PROJECTILE_FIELDS2, item);
      if (own2(raw, "type", item) !== "arrow") invalid3(`${item}.type is unsupported`);
      const hasDid = has(raw, "did");
      const hasShid = has(raw, "shid");
      if (hasDid === hasShid) invalid3(`${item} must provide exactly one of did or shid`);
      const did = nonNegativeInteger2(hasDid ? own2(raw, "did", item) : own2(raw, "shid", item), `${item}.did`);
      const hasTeam = has(raw, "team");
      const hasShootTeam = has(raw, "shootTeam");
      if (hasTeam && hasShootTeam) invalid3(`${item} must not provide both team and shootTeam`);
      const team = hasTeam ? integer2(own2(raw, "team", item), `${item}.team`) : hasShootTeam ? integer2(own2(raw, "shootTeam", item), `${item}.shootTeam`) : 0;
      return {
        x: finite2(own2(raw, "x", item), `${item}.x`),
        y: finite2(own2(raw, "y", item), `${item}.y`),
        a: finite2(own2(raw, "a", item), `${item}.a`),
        av: finite2(own2(raw, "av", item), `${item}.av`),
        did,
        xv: finite2(own2(raw, "xv", item), `${item}.xv`),
        yv: finite2(own2(raw, "yv", item), `${item}.yv`),
        fte: nonNegativeInteger2(own2(raw, "fte", item), `${item}.fte`),
        type: "arrow",
        team
      };
    });
  }
  function readFrame2(value, physics, mode) {
    const raw = value === void 0 ? {} : record2(value, "frame");
    fields(raw, /* @__PURE__ */ new Set(["capZones", "authoredCapZones", "projectiles"]), "frame");
    if (has(raw, "capZones") && has(raw, "authoredCapZones"))
      invalid3("frame.capZones and authoredCapZones are mutually exclusive");
    const rawProjectiles = has(raw, "projectiles") ? own2(raw, "projectiles", "frame") : void 0;
    const projectiles = rawProjectiles === void 0 ? [] : readProjectiles2(rawProjectiles, "frame.projectiles");
    if (projectiles.length > 0 && mode !== "ar" && mode !== "ard") {
      invalid3("frame.projectiles are only valid in Arrow modes ar and ard");
    }
    const capZones = has(raw, "authoredCapZones") ? createNativeClassicCapZones(
      own2(raw, "authoredCapZones", "frame"),
      physics
    ) : has(raw, "capZones") ? readLiveZones(own2(raw, "capZones", "frame"), physics.fixtures) : [];
    return { capZones, projectiles };
  }
  var BASE_DENSITY2 = 1 / Math.PI;
  function canonicalRadius2(balance) {
    return 1 + Math.max(Math.min((balance ?? 0) / 100, 1), -0.95);
  }
  function createNativeClassicWorld() {
    const nativeWorld = createNativeWorld();
    let disposed = false;
    function step(rawPhysics, rawDiscs, rawInputs, rawOptions = {}, rawFrame) {
      if (disposed) throw new Error("Native Classic world instance has been disposed");
      const options = readOptions2(rawOptions);
      const discs = readDiscs2(rawDiscs, options.knownPlayerIds, options.mode);
      const inputs = readInputs2(rawInputs, discs, options.mode);
      const { capZones, projectiles } = readFrame2(rawFrame, rawPhysics, options.mode);
      if (rawPhysics.ftu !== void 0 && options.simulate !== void 0 && options.simulate !== (rawPhysics.ftu === -1)) {
        invalid3("options.simulate must agree with physics.ftu; omit it to use the native countdown gate");
      }
      const simulate = options.simulate ?? rawPhysics.ftu === -1;
      for (const body of rawPhysics.bodies) {
        if (body?.fz.on) {
        }
      }
      for (const disc of discs) {
        if (!disc) continue;
        if (disc.lht !== 0) disc.lht--;
        if (disc.lht === 0) disc.lhid = -1;
      }
      const sorted = discs.filter((disc) => disc !== void 0).sort((a, b) => a.id - b.id);
      const byId = new Map(sorted.map((disc) => [disc.id, disc]));
      const isArrowMode = options.mode === "ar" || options.mode === "ard";
      const releasedArrows = [];
      if (simulate && isArrowMode) {
        for (const disc of sorted) {
          const bits = inputs.get(disc.id);
          if (disc.alive && (bits & INPUT_SECONDARY2) === 0 && disc.ds > 0) {
            const angle = disc.da * (Math.PI / 180);
            const speed = ARROW_SPEED_BASE2 + disc.ds;
            releasedArrows.push({
              x: disc.x + safeCos(angle) * ARROW_SPAWN_OFFSET,
              y: disc.y + safeSin(angle) * ARROW_SPAWN_OFFSET,
              a: angle,
              av: 0,
              did: disc.id,
              xv: safeCos(angle) * speed,
              yv: safeSin(angle) * speed,
              fte: ARROW_LIFETIME2,
              type: "arrow",
              team: options.teams[disc.id] ?? 1
            });
          }
        }
      }
      const releasedIds = new Set(releasedArrows.map((arrow) => arrow.did));
      let carrier;
      const physics = nativeWorld.stepWith(
        rawPhysics,
        {
          simulate: options.simulate,
          quality: options.quality,
          deltaMs: options.deltaMs,
          stepScale: options.stepScale
        },
        {
          build(context) {
            const B = context.backend;
            const Vec2 = B.Common.Math.b2Vec2;
            const bodies = /* @__PURE__ */ new Map();
            const radii = /* @__PURE__ */ new Map();
            const energies = /* @__PURE__ */ new Map();
            carrier = {
              bodies,
              radii,
              energies,
              arrowDrawStates: /* @__PURE__ */ new Map(),
              projectileBodies: /* @__PURE__ */ new Map(),
              projectileRecords: /* @__PURE__ */ new Map(),
              arrowContacts: [],
              outputProjectiles: [],
              capZones,
              capZoneContacts: [],
              capZoneTeamGoals: [],
              contacts: [],
              instantWin: [],
              deathCauses: /* @__PURE__ */ new Map(),
              arrowKilledDiscs: /* @__PURE__ */ new Set(),
              output: [],
              deaths: [],
              retainedSwings: /* @__PURE__ */ new Set(),
              firedSwings: /* @__PURE__ */ new Set(),
              swingCollideDestroyEvents: []
            };
            const listener = new B.Dynamics.b2ContactListener();
            listener.BeginContact = (contact) => {
              const fixtureA = contact.GetFixtureA();
              const fixtureB = contact.GetFixtureB();
              const dataA = fixtureA.GetUserData();
              const dataB = fixtureB.GetUserData();
              const bodyA = fixtureA.GetBody().GetUserData();
              const bodyB = fixtureB.GetBody().GetUserData();
              for (let pass = 0; pass < 2; pass++) {
                const body = pass === 0 ? bodyA : bodyB;
                const other = pass === 0 ? bodyB : bodyA;
                const subjectData = pass === 0 ? dataA : dataB;
                const otherData = pass === 0 ? dataB : dataA;
                if (body?.type === "disc" && other?.type === "phys" && otherData?.death === true) {
                  carrier.deathCauses.set(body.arrayID, 1);
                }
                if (body?.type === "disc" && other?.type === "phys" && otherData?.capzone === true && otherData.capType === 1 && subjectData?.type === "discbody") {
                  carrier.capZoneContacts.push({
                    zone: otherData.capID,
                    fixtureId: otherData.arrayID,
                    disc: body.arrayID
                  });
                  const zone = otherData.capID;
                  const team = body.team;
                  const byTeam = carrier.contacts[zone] ?? (carrier.contacts[zone] = []);
                  const entry = byTeam[team] ?? (byTeam[team] = { count: 0, players: [] });
                  entry.count++;
                  entry.players.push(body.arrayID);
                  contact.SetEnabled(false);
                }
                if (body?.type === "arrow" && other?.type === "phys" && otherData?.capzone === true) {
                  contact.SetEnabled(false);
                }
                if (body?.type === "phys" && other?.type === "phys" && otherData?.capzone === true && otherData.capType !== 1) {
                  carrier.capZoneTeamGoals.push({ zone: otherData.capID, team: otherData.capType });
                  carrier.instantWin[otherData.capType] = true;
                  contact.SetEnabled(false);
                }
                if (body?.type === "disc" && other?.type === "disc") {
                  const first = byId.get(body.arrayID);
                  const second = byId.get(other.arrayID);
                  if (options.noCollision || options.teamCollision && body.team === other.team) {
                    contact.SetEnabled(false);
                  } else if (first && second) {
                    if (first.swing !== void 0 && carrier.retainedSwings.has(first.id))
                      carrier.swingCollideDestroyEvents.push(first.id);
                    if (second.swing !== void 0 && carrier.retainedSwings.has(second.id))
                      carrier.swingCollideDestroyEvents.push(second.id);
                    first.lhid = second.id;
                    second.lhid = first.id;
                    first.lht = 120;
                    second.lht = 120;
                  }
                }
                if (body?.type === "arrow") {
                  if (other?.type === "disc") {
                    const hitDisc = byId.get(other.arrayID);
                    if (other.arrayID === body.discID || options.teamCollision && hitDisc && (options.teams[hitDisc.id] ?? 1) === body.team) {
                      contact.SetEnabled(false);
                      continue;
                    }
                    body.hitDiscsThisStep.push(other.arrayID);
                    carrier.arrowContacts.push({ projectile: body.arrayID, disc: other.arrayID, world: false });
                    if (options.mode === "ard") {
                      carrier.deathCauses.set(other.arrayID, 1);
                      carrier.arrowKilledDiscs.add(other.arrayID);
                    }
                  } else {
                    body.hitWorldThisStep = true;
                    carrier.arrowContacts.push({ projectile: body.arrayID, disc: null, world: true });
                  }
                }
                if (body?.type === "phys") {
                  const inputBody = context.physics.bodies[body.arrayID];
                  const zone = inputBody?.fz;
                  if (zone?.on === true) {
                    contact.SetEnabled(false);
                    const otherBodyHandle = pass === 0 ? fixtureB.GetBody() : fixtureA.GetBody();
                    const power = new Vec2(zone.x, zone.y);
                    if (zone.t === 1) {
                      const cos = safeCos(inputBody.a);
                      const sin = safeSin(inputBody.a);
                      const adjustedX = power.x * cos - power.y * sin;
                      const adjustedY = power.x * sin + power.y * cos;
                      power.x = adjustedX;
                      power.y = adjustedY;
                    }
                    if (zone.t === 2 || zone.t === 3) {
                      const coefficient = zone.t === 2 ? -zone.cf : zone.cf;
                      const vector = new Vec2(
                        inputBody.p[0] - otherBodyHandle.GetPosition().x,
                        inputBody.p[1] - otherBodyHandle.GetPosition().y
                      );
                      vector.Normalize();
                      vector.Multiply(coefficient);
                      power.x = vector.x;
                      power.y = vector.y;
                    }
                    if (other?.type === "disc" && zone.d || other?.type === "arrow" && zone.a || other?.type === "phys" && zone.p) {
                      otherBodyHandle.ApplyForce(power, otherBodyHandle.GetWorldCenter());
                    }
                  }
                }
              }
            };
            listener.PostSolve = (contact, impulse) => {
              const bodyA = contact.GetFixtureA().GetBody();
              const bodyB = contact.GetFixtureB().GetBody();
              const dataA = bodyA.GetUserData();
              const dataB = bodyB.GetUserData();
              if (dataA?.type === "disc" && dataB?.type === "phys") dataA.impulsesThisStep += impulse.normalImpulses[0];
              else if (dataA?.type === "phys" && dataB?.type === "disc")
                dataB.impulsesThisStep += impulse.normalImpulses[0];
            };
            context.world.SetContactListener(listener);
            for (const disc of sorted) {
              if (!disc.alive) continue;
              const bits = inputs.get(disc.id);
              const heavy = (bits & INPUT_HEAVY2) !== 0;
              const radius = canonicalRadius2(options.balances[disc.id]);
              const arrowDrawing = isArrowMode && disc.ds !== 0;
              carrier.arrowDrawStates.set(disc.id, arrowDrawing);
              const retainedSwing = options.mode === "sp" && disc.swing !== void 0 && (bits & INPUT_SECONDARY2) !== 0;
              if (retainedSwing) carrier.retainedSwings.add(disc.id);
              let energy = disc.energy;
              if (options.mode === "sp") {
                if (retainedSwing) {
                  energy = Math.max(0, energy - 4);
                  if (energy < 500) {
                    energy = 0;
                    disc.swing = void 0;
                  }
                } else {
                  energy = Math.min(1e3, energy + 3);
                }
              } else if (isArrowMode) {
                if (simulate) energy = Math.min(1e3, energy + ARROW_ENERGY_RECHARGE);
              } else if (options.mode !== "bs") {
                energy = heavy ? Math.max(0, disc.energy - 10) : Math.min(1e3, disc.energy + 5);
              }
              if (releasedIds.has(disc.id)) {
                energy = ARROW_FIRE_ENERGY2;
                disc.ds = 0;
              }
              if (simulate && isArrowMode && (bits & INPUT_SECONDARY2) !== 0 && energy === 1e3) {
                if (disc.ds < 100) disc.ds = disc.ds + 1;
                if ((bits & INPUT_LEFT2) !== 0) disc.da = wrapDegrees2(disc.da - 5);
                if ((bits & INPUT_RIGHT2) !== 0) disc.da = wrapDegrees2(disc.da + 5);
              }
              const density = heavy && !arrowDrawing && options.mode !== "bs" ? BASE_DENSITY2 + 3.7 * (energy / 1e3) * BASE_DENSITY2 : BASE_DENSITY2;
              radii.set(disc.id, radius);
              energies.set(disc.id, energy);
              const definition = new B.Dynamics.b2BodyDef();
              definition.type = B.Dynamics.b2Body.b2_dynamicBody;
              definition.position.Set(disc.x, disc.y);
              definition.fixedRotation = true;
              definition.linearDamping = 0.01;
              definition.linearVelocity.Set(disc.xv, disc.yv);
              definition.angularVelocity = disc.angularVelocity;
              definition.angle = disc.angle;
              definition.angularDamping = 3.4;
              definition.bullet = true;
              definition.userData = {
                type: "disc",
                arrayID: disc.id,
                team: options.teams[disc.id] ?? 1,
                impulsesThisStep: 0
              };
              const body = context.world.CreateBody(definition);
              const fixture = new B.Dynamics.b2FixtureDef();
              fixture.shape = new B.Collision.Shapes.b2CircleShape(radius);
              fixture.density = density;
              fixture.friction = 1337e-6;
              fixture.restitution = 0.95;
              fixture.filter.categoryBits = 1;
              fixture.filter.maskBits = 65535;
              fixture.filter.groupIndex = 0;
              fixture.userData = { type: "discbody" };
              body.CreateFixture(fixture);
              body.SetLinearVelocity(new Vec2(disc.xv, disc.yv));
              bodies.set(disc.id, body);
            }
            return carrier;
          },
          afterMap(context) {
            for (let zone = 0; zone < carrier.capZones.length; zone++) {
              const state = carrier.capZones[zone];
              const fixture = context.fixtures[state.i];
              if (!fixture) continue;
              Object.assign(fixture.GetUserData(), { capzone: true, capID: zone, capType: state.ty, fixtureID: state.i });
            }
            if (options.mode === "sp") {
              const Vec2 = context.backend.Common.Math.b2Vec2;
              const DistanceJointDef = context.backend.Dynamics.Joints.b2DistanceJointDef;
              for (const disc of sorted) {
                if (!disc.alive || disc.swing === void 0 || !carrier.retainedSwings.has(disc.id)) continue;
                const discBody = carrier.bodies.get(disc.id);
                const targetBody = context.bodies[disc.swing.b];
                if (discBody === void 0 || targetBody === void 0) continue;
                const anchorWorld = targetBody.GetWorldPoint(new Vec2(disc.swing.p[0], disc.swing.p[1]));
                const discPosition = discBody.GetPosition();
                const distanceFromPlayer = Math.sqrt(
                  (discPosition.x - anchorWorld.x) ** 2 + (discPosition.y - anchorWorld.y) ** 2
                );
                const jointDefinition = new DistanceJointDef();
                jointDefinition.bodyA = discBody;
                jointDefinition.bodyB = targetBody;
                jointDefinition.localAnchorA.Set(0, 0);
                jointDefinition.localAnchorB.Set(disc.swing.p[0], disc.swing.p[1]);
                jointDefinition.length = disc.swing.l;
                jointDefinition.frequencyHz = distanceFromPlayer < disc.swing.l ? 0.01 : 2;
                jointDefinition.dampingRatio = 0;
                jointDefinition.collideConnected = true;
                context.world.CreateJoint(jointDefinition);
              }
            }
          },
          buildProjectiles(context) {
            if (projectiles.length === 0) return;
            const B = context.backend;
            const Vec2 = B.Common.Math.b2Vec2;
            const Body = B.Dynamics.b2Body;
            const BodyDef = B.Dynamics.b2BodyDef;
            const FixtureDef = B.Dynamics.b2FixtureDef;
            const PolygonShape = B.Collision.Shapes.b2PolygonShape;
            for (let index = 0; index < projectiles.length; index++) {
              const arrow = projectiles[index];
              if (!arrow) continue;
              const definition = new BodyDef();
              definition.type = Body.b2_dynamicBody;
              definition.position.Set(arrow.x, arrow.y);
              const velocity = new Vec2(arrow.xv, arrow.yv);
              if (velocity.Length() > ARROW_MIN_ANGLE_SPEED2) {
                definition.angle = safeATan2(arrow.yv, arrow.xv);
                definition.angularVelocity = 0;
              } else {
                definition.angle = arrow.a;
                definition.angularVelocity = arrow.av;
              }
              definition.angularDamping = 0;
              definition.bullet = true;
              definition.userData = {
                type: arrow.type,
                arrayID: index,
                discID: arrow.did,
                hitDiscsThisStep: [],
                hitWorldThisStep: false,
                destroyThisStep: false,
                team: arrow.team,
                fte: arrow.fte
              };
              const body = context.world.CreateBody(definition);
              const shape = new PolygonShape();
              shape.SetAsOrientedBox(ARROW_HALF_WIDTH2, ARROW_HALF_HEIGHT2, new Vec2(0, 0), 0);
              const fixture = new FixtureDef();
              fixture.shape = shape;
              fixture.density = ARROW_DENSITY2;
              fixture.friction = ARROW_FRICTION2;
              fixture.restitution = ARROW_RESTITUTION2;
              fixture.isSensor = false;
              fixture.userData = { type: arrow.type, arrayID: index };
              body.CreateFixture(fixture);
              body.SetLinearVelocity(velocity);
              carrier.projectileBodies.set(index, body);
              carrier.projectileRecords.set(index, definition.userData);
            }
          },
          beforeStep(context) {
            if (!context.options.simulate) return;
            const Vec2 = context.backend.Common.Math.b2Vec2;
            for (const disc of sorted) {
              const body = carrier.bodies.get(disc.id);
              if (!body) continue;
              const bits = inputs.get(disc.id);
              const radius = carrier.radii.get(disc.id);
              const radiusSquared = Math.PI * radius * radius / (Math.PI * 1 * 1);
              if (!carrier.arrowDrawStates.get(disc.id)) {
                const maximum = (options.fly ? 20 : 12) * radiusSquared;
                const force = new Vec2(0, 0);
                if ((bits & INPUT_UP2) !== 0) force.y = -maximum;
                else if ((bits & INPUT_DOWN2) !== 0) force.y = maximum;
                if ((bits & INPUT_LEFT2) !== 0) force.x = -maximum;
                else if ((bits & INPUT_RIGHT2) !== 0) force.x = maximum;
                if ((bits & INPUT_HEAVY2) !== 0) force.Multiply(0.7);
                body.ApplyForce(force, body.GetWorldCenter());
              }
              if ((bits & 4) !== 0 && Math.abs(body.GetLinearVelocity().y) < 4) {
                const start = new Vec2(disc.x, disc.y);
                const end = new Vec2(disc.x, disc.y + radius + 0.15);
                context.world.RayCast(
                  (fixture) => {
                    const bodyData = fixture.GetBody().GetUserData();
                    if (!bodyData || bodyData.type !== "phys") return -1;
                    if (context.physics.bodies[bodyData.arrayID]?.fz?.on === true) return -1;
                    const data = fixture.GetUserData();
                    const collidesWithDisc = (fixture.GetFilterData().maskBits & 1) === 1;
                    if (!data || data.capzone || data.death === true || !collidesWithDisc) return -1;
                    body.GetLinearVelocity().y -= 10;
                    return 0;
                  },
                  start,
                  end
                );
              }
              if (options.mode === "sp" && disc.swing === void 0 && (bits & INPUT_SECONDARY2) !== 0 && carrier.energies.get(disc.id) > 500) {
                const discPosition = new Vec2(disc.x, disc.y);
                const candidates = [];
                const aabb = new context.backend.Collision.b2AABB();
                aabb.lowerBound = new Vec2(discPosition.x - 10, discPosition.y - 10);
                aabb.upperBound = new Vec2(discPosition.x + 10, discPosition.y + 10);
                context.world.QueryAABB((fixture) => {
                  const bodyData = fixture.GetBody().GetUserData();
                  const fixtureData = fixture.GetUserData();
                  if (bodyData?.type !== "phys" || fixtureData?.capzone === true || fixtureData?.noGrapple === true)
                    return true;
                  if (context.physics.bodies[bodyData.arrayID]?.fz?.on === true) return true;
                  candidates.push(fixture);
                  return true;
                }, aabb);
                const scored = [];
                for (const fixture of candidates) {
                  const shape = fixture.GetShape();
                  const targetBody = fixture.GetBody();
                  if (shape.GetType() === 0) {
                    const center = targetBody.GetWorldPoint(shape.GetLocalPosition());
                    const offsetX = discPosition.x - center.x;
                    const offsetY = discPosition.y - center.y;
                    const centerDistance = Math.sqrt(offsetX * offsetX + offsetY * offsetY);
                    const hitLength = centerDistance - shape.GetRadius();
                    if (hitLength < 10) {
                      const hitRatio = centerDistance > 0 ? hitLength / centerDistance : 0;
                      scored.push({
                        body: targetBody,
                        fixture,
                        wp: new Vec2(discPosition.x - offsetX * hitRatio, discPosition.y - offsetY * hitRatio),
                        d: hitLength
                      });
                    }
                  } else {
                    const vertices = shape.GetVertices();
                    for (let vertexIndex = 0; vertexIndex < vertices.length; vertexIndex++) {
                      const nextIndex = vertexIndex + 1 >= vertices.length ? 0 : vertexIndex + 1;
                      const start = targetBody.GetWorldPoint(vertices[vertexIndex]);
                      const end = targetBody.GetWorldPoint(vertices[nextIndex]);
                      const segmentX = end.x - start.x;
                      const segmentY = end.y - start.y;
                      const lengthSquared = segmentX * segmentX + segmentY * segmentY;
                      let ratio = lengthSquared > 0 ? ((discPosition.x - start.x) * segmentX + (discPosition.y - start.y) * segmentY) / lengthSquared : 0;
                      ratio = Math.max(0, Math.min(1, ratio));
                      const projection = new Vec2(start.x + segmentX * ratio, start.y + segmentY * ratio);
                      const distance = Math.sqrt(
                        (projection.x - discPosition.x) ** 2 + (projection.y - discPosition.y) ** 2
                      );
                      if (distance < 10) {
                        scored.push({ body: targetBody, fixture, wp: projection, d: distance });
                      }
                    }
                  }
                }
                scored.sort((left, right) => left.d - right.d);
                for (const candidate of scored) {
                  if (candidate.fixture.GetUserData()?.innerGrapple === true || candidate.fixture.TestPoint(discPosition) === false) {
                    const localPoint = candidate.body.GetLocalPoint(candidate.wp);
                    disc.swing = {
                      b: candidate.body.GetUserData().arrayID,
                      p: [localPoint.x, localPoint.y],
                      l: Math.sqrt((candidate.wp.x - discPosition.x) ** 2 + (candidate.wp.y - discPosition.y) ** 2)
                    };
                    carrier.firedSwings.add(disc.id);
                    break;
                  }
                }
              }
            }
          },
          extract(context) {
            for (let zone = 0; zone < carrier.contacts.length; zone++) {
              const byTeam = carrier.contacts[zone];
              if (!byTeam) continue;
              const state = carrier.capZones[zone];
              if (!state || state.f !== -1) continue;
              let entityCount = 0;
              let touchCount = 0;
              let representative = -1;
              for (let team = 0; team < byTeam.length; team++) {
                const entry = byTeam[team];
                if (!entry) continue;
                entityCount += team === 1 ? entry.count : 1;
                touchCount += entry.count;
                representative = entry.players[0];
              }
              if (entityCount > 1) {
                const ffa = byTeam[1];
                if (ffa && !ffa.players.includes(state.o)) state.p = Math.max(0, state.p - touchCount);
              } else if (entityCount === 1) {
                const team = options.teams[representative] ?? 1;
                const capTeam = team === 1 ? representative : team;
                if (state.o === -1) {
                  state.p = 1;
                  state.o = capTeam;
                  state.ot = team;
                } else if (capTeam !== state.o) {
                  state.p -= options.teamCollision ? byTeam[capTeam].count : 1;
                  if (state.p <= 0) {
                    state.p = 0;
                    state.o = capTeam;
                    state.ot = team;
                  }
                } else {
                  state.p += options.teamCollision ? byTeam[capTeam].count : 1;
                  if (state.p > state.l) state.p = state.l;
                }
              }
            }
            for (const state of carrier.capZones) {
              if (state.p < state.l) continue;
              if (state.f === -1) state.f = 20;
              else if (state.f !== 0) state.f--;
              else if (state.ot === 1) {
                for (const disc of sorted)
                  if (carrier.bodies.has(disc.id) && disc.id !== state.o) carrier.deathCauses.set(disc.id, 3);
              } else {
                for (const disc of sorted) {
                  if (carrier.bodies.has(disc.id) && (options.teams[disc.id] ?? 1) !== state.ot)
                    carrier.deathCauses.set(disc.id, 3);
                }
              }
            }
            for (let team = 0; team < carrier.instantWin.length; team++) {
              if (!carrier.instantWin[team]) continue;
              for (const disc of sorted) {
                if (carrier.bodies.has(disc.id) && (options.teams[disc.id] ?? 1) !== team)
                  carrier.deathCauses.set(disc.id, 3);
              }
            }
            const centreX = 365 / context.physics.ppm;
            const centreY = 250 / context.physics.ppm;
            const floor = 500 / context.physics.ppm;
            const radialLimit = 850 / context.physics.ppm;
            for (const disc of sorted) {
              const body = carrier.bodies.get(disc.id);
              if (!body) continue;
              const position = body.GetPosition();
              const dx = position.x - centreX;
              const dy = position.y - centreY;
              if (position.y > floor || options.radialBounds && Math.sqrt(dx * dx + dy * dy) > radialLimit) {
                carrier.deathCauses.set(disc.id, 4);
              }
            }
            carrier.output = discs.map((disc) => {
              if (!disc) return void 0;
              const body = carrier.bodies.get(disc.id);
              const cause = carrier.deathCauses.get(disc.id);
              const respawned = cause !== void 0 && cause !== 3 && options.respawn;
              const position = body.GetPosition();
              const velocity = body.GetLinearVelocity();
              if (cause !== void 0) {
                carrier.deaths.push({
                  id: disc.id,
                  cause: cause === 1 ? carrier.arrowKilledDiscs.has(disc.id) ? "arrow" : "lethal-contact" : cause === 3 ? "capture" : "out-of-world",
                  x: position.x,
                  y: position.y,
                  xv: velocity.x,
                  yv: velocity.y
                });
                if (!respawned) return void 0;
              }
              let swing;
              let energy = carrier.energies.get(disc.id);
              if (options.mode === "sp") {
                if (carrier.retainedSwings.has(disc.id)) {
                  const impulse = body.GetUserData().impulsesThisStep;
                  if (!carrier.swingCollideDestroyEvents.includes(disc.id) && impulse < 300) {
                    swing = disc.swing;
                  } else {
                    energy = 0;
                  }
                } else if (disc.swing !== void 0 && carrier.firedSwings.has(disc.id)) {
                  swing = disc.swing;
                }
                if (respawned) swing = void 0;
              }
              return {
                id: disc.id,
                x: respawned ? disc.sx : position.x,
                y: respawned ? disc.sy : position.y,
                xv: respawned ? disc.sxv : velocity.x,
                yv: respawned ? disc.syv : velocity.y,
                angle: body.GetAngle(),
                angularVelocity: body.GetAngularVelocity(),
                radius: carrier.radii.get(disc.id),
                energy,
                heavy: (inputs.get(disc.id) & 16) !== 0,
                alive: true,
                lhid: disc.lhid,
                lht: disc.lht,
                sx: disc.sx,
                sy: disc.sy,
                sxv: disc.sxv,
                syv: disc.syv,
                ni: respawned,
                ds: disc.ds,
                da: disc.da,
                vt: disc.vt,
                ...swing === void 0 ? {} : { swing }
              };
            });
            const outputProjectiles = Array.from(
              { length: projectiles.length },
              () => void 0
            );
            projectiles.forEach((arrow, index) => {
              if (!arrow) return;
              const record5 = carrier.projectileRecords.get(index);
              const body = carrier.projectileBodies.get(index);
              if (!body || !record5 || record5.destroyThisStep || record5.fte <= 0) return;
              outputProjectiles[index] = {
                x: body.GetPosition().x,
                y: body.GetPosition().y,
                xv: body.GetLinearVelocity().x,
                yv: body.GetLinearVelocity().y,
                a: body.GetAngle(),
                av: body.GetAngularVelocity(),
                did: arrow.did,
                fte: Math.max(0, arrow.fte - 1),
                type: arrow.type,
                team: arrow.team
              };
            });
            while (outputProjectiles.length > 0 && outputProjectiles[outputProjectiles.length - 1] === void 0) {
              outputProjectiles.pop();
            }
            outputProjectiles.push(...releasedArrows);
            carrier.outputProjectiles = outputProjectiles;
          }
        }
      );
      return {
        physics,
        discs: carrier.output,
        projectiles: carrier.outputProjectiles,
        arrowContacts: carrier.arrowContacts,
        capZones: carrier.capZones,
        capZoneContacts: carrier.capZoneContacts,
        capZoneTeamGoals: carrier.capZoneTeamGoals,
        hits: carrier.output.filter((disc) => disc !== void 0 && disc.lht > 0 && disc.lhid >= 0).map((disc) => ({ player: disc.id, other: disc.lhid })),
        deaths: carrier.deaths
      };
    }
    return {
      step,
      dispose() {
        if (disposed) return;
        disposed = true;
        nativeWorld.dispose();
      }
    };
  }

  // src/core/football-physics.ts
  var GRAVITY_X = 0;
  var GRAVITY_Y2 = 0;
  var PPM = 11;
  var PITCH_WIDTH = 730;
  var PITCH_HEIGHT = 500;
  var GOAL_HEIGHT = 13;
  var BORDER_THICKNESS = 5;
  var BORDER_THICKNESS_X_INNER = 25;
  var BORDER_THICKNESS_Y_INNER = 70;
  var KICKOFF_COUNTDOWN = 120;
  var GOAL_FREEZE = 90;
  var BALL_RADIUS = 0.7;
  var BALL_MASS = 0.6;
  var BALL_RESTITUTION = 0.4;
  var BALL_DAMPING = 0.6;
  var BALL_CATEGORY = 4;
  var PLAYER_RADIUS = 1;
  var PLAYER_MASS = 1.05;
  var PLAYER_RESTITUTION = 0.4;
  var PLAYER_DAMPING = 2.4;
  var PLAYER_CATEGORY = 2;
  var MOVE_FORCE = 32;
  var ACTION_SLOWDOWN = 0.7;
  var KICK_REACH_EXTRA = 0.6;
  var KICK_IMPULSE = 15;
  var WALL_FRICTION = 0;
  var WALL_RESTITUTION = 0.8;
  var WALL_MASK = 4;
  var POST_FRICTION = 0;
  var POST_RESTITUTION = 0.9;
  var POST_MASK = 6;
  var POST_RADIUS = 8;
  var BOUNCE_IMPULSE_THRESHOLD = 1;
  var BOUNCE_SOUND_FRAMES = 5;
  var KICK_SOUND_FRAMES = 10;
  var GOAL_SOUND_FRAMES = 5;
  var STEP_DURATION = 30;
  var VELOCITY_ITERATIONS = 2;
  var POSITION_ITERATIONS = 6;
  var MAX_ID = 4294967295;
  function invalid4(reason) {
    throw new Error(`Invalid football physics input: ${reason}`);
  }
  function isRecord2(value) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }
  function ownData2(value, key, label) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === void 0 || !("value" in descriptor)) invalid4(`${label}.${key} must be an own data property`);
    return descriptor.value;
  }
  function finite3(value, label) {
    if (typeof value !== "number" || !Number.isFinite(value)) invalid4(`${label} must be a finite number`);
    return value;
  }
  function integer3(value, label) {
    if (typeof value !== "number" || !Number.isSafeInteger(value)) invalid4(`${label} must be a safe integer`);
    return value;
  }
  function boolean2(value, label) {
    if (typeof value !== "boolean") invalid4(`${label} must be a boolean`);
    return value;
  }
  var STATE_FIELDS = /* @__PURE__ */ new Set([
    "scores",
    "goalHeight",
    "borderThickness",
    "borderThicknessXInner",
    "borderThicknessYInner",
    "ppm",
    "fte",
    "ftu",
    "lscr",
    "ni",
    "ball",
    "players",
    "seed",
    "discs",
    "sts",
    "rc",
    "playersLeft"
  ]);
  var DISC_FIELDS2 = /* @__PURE__ */ new Set(["x", "y", "xv", "yv", "team", "kickReady"]);
  var BALL_FIELDS = /* @__PURE__ */ new Set(["x", "y", "xv", "yv"]);
  var SOUND_FIELDS = /* @__PURE__ */ new Set(["i", "v", "p", "f", "pl"]);
  var INPUT_FIELDS = /* @__PURE__ */ new Set(["left", "right", "up", "down", "action", "action2"]);
  function readPlayers(value) {
    if (!Array.isArray(value)) invalid4("state.players must be an array");
    const players = [];
    const seen = /* @__PURE__ */ new Set();
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (descriptor === void 0 || descriptor.value === void 0) continue;
      if (!("value" in descriptor)) invalid4(`state.players[${index}] must be an own data property`);
      const raw = descriptor.value;
      const label = `state.players[${index}]`;
      if (!isRecord2(raw)) invalid4(`${label} must be a plain object`);
      const id = integer3(ownData2(raw, "id", label), `${label}.id`);
      const team = integer3(ownData2(raw, "team", label), `${label}.team`);
      if (id < 0 || id > MAX_ID) invalid4(`${label}.id must be in [0, ${MAX_ID}]`);
      if (seen.has(id)) invalid4(`${label}.id ${id} is duplicated`);
      seen.add(id);
      players[index] = { id, team };
    }
    return players;
  }
  function readDiscs3(value, players) {
    if (!Array.isArray(value)) invalid4("state.discs must be an array");
    const discs = [];
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (descriptor === void 0 || descriptor.value === void 0) continue;
      if (!("value" in descriptor)) invalid4(`state.discs[${index}] must be an own data property`);
      const raw = descriptor.value;
      const label = `state.discs[${index}]`;
      if (!isRecord2(raw)) invalid4(`${label} must be a plain object`);
      for (const key of Reflect.ownKeys(raw)) {
        if (typeof key !== "string" || !DISC_FIELDS2.has(key)) invalid4(`${label} has unsupported field ${String(key)}`);
      }
      if (!players[index]) invalid4(`${label} has no matching players[${index}] entry`);
      discs[index] = Object.freeze({
        x: finite3(ownData2(raw, "x", label), `${label}.x`),
        y: finite3(ownData2(raw, "y", label), `${label}.y`),
        xv: finite3(ownData2(raw, "xv", label), `${label}.xv`),
        yv: finite3(ownData2(raw, "yv", label), `${label}.yv`),
        team: integer3(ownData2(raw, "team", label), `${label}.team`),
        kickReady: boolean2(ownData2(raw, "kickReady", label), `${label}.kickReady`)
      });
    }
    return discs;
  }
  function readSounds(value) {
    if (!Array.isArray(value)) invalid4("state.sts must be an array");
    return value.map((raw, index) => {
      const label = `state.sts[${index}]`;
      if (!isRecord2(raw)) invalid4(`${label} must be a plain object`);
      for (const key of Reflect.ownKeys(raw)) {
        if (typeof key !== "string" || !SOUND_FIELDS.has(key)) invalid4(`${label} has unsupported field ${String(key)}`);
      }
      const i = ownData2(raw, "i", label);
      if (typeof i !== "string") invalid4(`${label}.i must be a string`);
      const f = integer3(ownData2(raw, "f", label), `${label}.f`);
      if (f < 0) invalid4(`${label}.f must be nonnegative`);
      const sound = { i, f };
      if (Object.prototype.hasOwnProperty.call(raw, "v")) {
        const v = ownData2(raw, "v", label);
        if (typeof v !== "number" || !Number.isFinite(v)) invalid4(`${label}.v must be a finite number`);
        sound.v = v;
      }
      if (Object.prototype.hasOwnProperty.call(raw, "p")) {
        const p = ownData2(raw, "p", label);
        if (typeof p !== "string") invalid4(`${label}.p must be a string`);
        sound.p = p;
      }
      return Object.freeze(sound);
    });
  }
  function readState(value) {
    if (!isRecord2(value)) invalid4("state must be a plain object");
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !STATE_FIELDS.has(key)) invalid4(`state has unsupported field ${String(key)}`);
    }
    const scores = ownData2(value, "scores", "state");
    if (!Array.isArray(scores) || scores.length !== 4) invalid4("state.scores must be an array of four entries");
    const scoreValues = [];
    for (let index = 0; index < scores.length; index++) {
      const score = finite3(
        ownData2(scores, String(index), "state.scores"),
        `state.scores[${index}]`
      );
      if (score < 0) invalid4(`state.scores[${index}] must be nonnegative`);
      scoreValues.push(score);
    }
    const goalHeight = integer3(ownData2(value, "goalHeight", "state"), "state.goalHeight");
    const borderThickness = integer3(ownData2(value, "borderThickness", "state"), "state.borderThickness");
    const borderThicknessXInner = integer3(
      ownData2(value, "borderThicknessXInner", "state"),
      "state.borderThicknessXInner"
    );
    const borderThicknessYInner = integer3(
      ownData2(value, "borderThicknessYInner", "state"),
      "state.borderThicknessYInner"
    );
    const ppm = finite3(ownData2(value, "ppm", "state"), "state.ppm");
    if (ppm <= 0) invalid4("state.ppm must be positive");
    const fte = integer3(ownData2(value, "fte", "state"), "state.fte");
    const ftu = integer3(ownData2(value, "ftu", "state"), "state.ftu");
    const lscr = integer3(ownData2(value, "lscr", "state"), "state.lscr");
    const ni = boolean2(ownData2(value, "ni", "state"), "state.ni");
    if (fte < -1) invalid4("state.fte must be at least -1");
    if (ftu < -1) invalid4("state.ftu must be at least -1");
    const rawBall = ownData2(value, "ball", "state");
    if (!isRecord2(rawBall)) invalid4("state.ball must be a plain object");
    for (const key of Reflect.ownKeys(rawBall)) {
      if (typeof key !== "string" || !BALL_FIELDS.has(key)) invalid4(`state.ball has unsupported field ${String(key)}`);
    }
    const ball = Object.freeze({
      x: finite3(ownData2(rawBall, "x", "state.ball"), "state.ball.x"),
      y: finite3(ownData2(rawBall, "y", "state.ball"), "state.ball.y"),
      xv: finite3(ownData2(rawBall, "xv", "state.ball"), "state.ball.xv"),
      yv: finite3(ownData2(rawBall, "yv", "state.ball"), "state.ball.yv")
    });
    const seed = integer3(ownData2(value, "seed", "state"), "state.seed");
    if (seed < 0 || seed > MAX_ID) invalid4(`state.seed must be in [0, ${MAX_ID}]`);
    const players = readPlayers(ownData2(value, "players", "state"));
    const discs = readDiscs3(ownData2(value, "discs", "state"), players);
    const sts = readSounds(ownData2(value, "sts", "state"));
    const rc = Object.prototype.hasOwnProperty.call(value, "rc") ? integer3(ownData2(value, "rc", "state"), "state.rc") : void 0;
    const playersLeft = Object.prototype.hasOwnProperty.call(value, "playersLeft") ? readPlayersLeft(ownData2(value, "playersLeft", "state"), players) : void 0;
    return {
      scores: scoreValues,
      goalHeight,
      borderThickness,
      borderThicknessXInner,
      borderThicknessYInner,
      ppm,
      fte,
      ftu,
      lscr,
      ni,
      ball,
      players,
      seed,
      discs,
      sts,
      ...rc === void 0 ? {} : { rc },
      ...playersLeft === void 0 ? {} : { playersLeft }
    };
  }
  function readPlayersLeft(value, players) {
    if (!Array.isArray(value)) invalid4("state.playersLeft must be an array");
    const result = [];
    for (let index = 0; index < value.length; index++) {
      const entry = ownData2(value, String(index), "state.playersLeft");
      if (typeof entry !== "number" || !Number.isInteger(entry) || entry < 0)
        invalid4(`state.playersLeft[${index}] must be a nonnegative integer`);
      result.push(entry);
    }
    return Object.freeze(result);
  }
  function readInputs3(value, players) {
    if (!isRecord2(value)) invalid4("inputs must be a plain object keyed by player index");
    if (Object.getOwnPropertySymbols(value).length > 0) invalid4("symbol input keys are not supported");
    const known = /* @__PURE__ */ new Set();
    for (let index = 0; index < players.length; index++) if (players[index]) known.add(index);
    const inputs = /* @__PURE__ */ new Map();
    for (const key of Object.getOwnPropertyNames(value)) {
      if (!/^(?:0|[1-9][0-9]*)$/.test(key))
        invalid4(`input key ${JSON.stringify(key)} is not a canonical decimal player index`);
      const index = Number(key);
      if (!known.has(index)) invalid4(`input for unknown player index ${key}`);
      const raw = ownData2(value, key, "inputs");
      if (!isRecord2(raw)) invalid4(`inputs[${key}] must be a plain object`);
      for (const field of Reflect.ownKeys(raw)) {
        if (typeof field !== "string" || !INPUT_FIELDS.has(field))
          invalid4(`inputs[${key}] has unsupported field ${String(field)}`);
      }
      inputs.set(
        index,
        Object.freeze({
          left: boolean2(ownData2(raw, "left", `inputs[${key}]`), `inputs[${key}].left`),
          right: boolean2(ownData2(raw, "right", `inputs[${key}]`), `inputs[${key}].right`),
          up: boolean2(ownData2(raw, "up", `inputs[${key}]`), `inputs[${key}].up`),
          down: boolean2(ownData2(raw, "down", `inputs[${key}]`), `inputs[${key}].down`),
          action: boolean2(ownData2(raw, "action", `inputs[${key}]`), `inputs[${key}].action`),
          action2: boolean2(ownData2(raw, "action2", `inputs[${key}]`), `inputs[${key}].action2`)
        })
      );
    }
    for (const index of known) {
      if (!inputs.has(index)) invalid4(`missing input for player index ${index}`);
    }
    return inputs;
  }
  function createFootballState(players, seed) {
    if (!Array.isArray(players)) invalid4("players must be an array");
    const validated = readPlayers(players);
    const playerCount = [0, 0, 0, 0];
    const discs = [];
    for (let index = 0; index < validated.length; index++) {
      const player = validated[index];
      if (!player) continue;
      const team = player.team;
      if (team !== 2 && team !== 3) continue;
      const xOffset = team === 3 ? -250 : 250;
      const xPos = PITCH_WIDTH / 2 + xOffset;
      let yOffset = Math.ceil(playerCount[team] / 2) * 80;
      if (team === 2) {
        if (playerCount[team] % 2 === 0) yOffset = -yOffset;
      } else {
        if (playerCount[team] % 2 === 1) yOffset = -yOffset;
      }
      const yPos = PITCH_HEIGHT / 2 + yOffset;
      discs[index] = Object.freeze({
        x: xPos / PPM,
        y: yPos / PPM,
        xv: 0,
        yv: 0,
        team,
        kickReady: true
      });
      playerCount[team]++;
    }
    return Object.freeze({
      scores: [0, 0, 0, 0],
      goalHeight: GOAL_HEIGHT,
      borderThickness: BORDER_THICKNESS,
      borderThicknessXInner: BORDER_THICKNESS_X_INNER,
      borderThicknessYInner: BORDER_THICKNESS_Y_INNER,
      ppm: PPM,
      fte: -1,
      ftu: KICKOFF_COUNTDOWN,
      lscr: -1,
      ni: true,
      ball: Object.freeze({ x: PITCH_WIDTH / 2 / PPM, y: PITCH_HEIGHT / 2 / PPM, xv: 0, yv: 0 }),
      players: validated.map((player) => player === void 0 ? void 0 : Object.freeze({ ...player })),
      seed,
      discs: Object.freeze(discs),
      sts: []
    });
  }
  function createFootballPhysics() {
    const B = createBackend();
    const Vec2 = B.Common.Math.b2Vec2;
    let world = new B.Dynamics.b2World(new Vec2(GRAVITY_X, GRAVITY_Y2));
    world.SetWarmStarting(false);
    const listener = {};
    let soundsThisStep = [];
    listener.PostSolve = (contact, impulse) => {
      const bodyA = contact.GetFixtureA().GetBody();
      const bodyB = contact.GetFixtureB().GetBody();
      const dataA = bodyA.GetUserData();
      const dataB = bodyB.GetUserData();
      if (dataA?.type === "ball" || dataB?.type === "ball") {
        const value = impulse.normalImpulses[0];
        if (value > BOUNCE_IMPULSE_THRESHOLD) {
          soundsThisStep.push({ i: "footBounce", v: value, f: BOUNCE_SOUND_FRAMES });
        }
      }
    };
    listener.EndContact = () => {
    };
    listener.PreSolve = () => {
    };
    listener.BeginContact = () => {
    };
    const Body = B.Dynamics.b2Body;
    const CircleShape = B.Collision.Shapes.b2CircleShape;
    const PolygonShape = B.Collision.Shapes.b2PolygonShape;
    const BodyDef = B.Dynamics.b2BodyDef;
    const FixtureDef = B.Dynamics.b2FixtureDef;
    let disposed = false;
    function step(rawState, rawInputs) {
      if (disposed) throw new Error("Football physics instance has been disposed");
      const state = readState(rawState);
      const inputs = readInputs3(rawInputs, state.players);
      soundsThisStep = [];
      world.novakReset();
      world.SetContactListener(listener);
      const ppm = state.ppm;
      const wallWidth = (PITCH_WIDTH - state.borderThickness * 2 - state.borderThicknessXInner * 2) / ppm;
      const wallHeight = (PITCH_HEIGHT - state.borderThickness * 2 - state.borderThicknessYInner * 2) / ppm;
      const thick5 = 5 / ppm;
      const goalHeight = state.goalHeight;
      const thick8 = POST_RADIUS / ppm;
      const wallDef = new BodyDef();
      wallDef.type = Body.b2_staticBody;
      wallDef.position.Set(PITCH_WIDTH / 2 / ppm, PITCH_HEIGHT / 2 / ppm);
      const wallBody = world.CreateBody(wallDef);
      const wallFixture = new FixtureDef();
      wallFixture.friction = WALL_FRICTION;
      wallFixture.restitution = WALL_RESTITUTION;
      wallFixture.filter.maskBits = WALL_MASK;
      const wallShape = new PolygonShape();
      wallFixture.shape = wallShape;
      const rects = [
        {
          points: [
            [wallWidth / 2 + thick5, -wallHeight / 2],
            [-wallWidth / 2 - thick5, -wallHeight / 2],
            [-wallWidth / 2 - thick5, -wallHeight / 2 - thick5],
            [wallWidth / 2 + thick5, -wallHeight / 2 - thick5]
          ],
          reversed: false
        },
        {
          points: [
            [wallWidth / 2 + thick5, wallHeight / 2],
            [-wallWidth / 2 - thick5, wallHeight / 2],
            [-wallWidth / 2 - thick5, wallHeight / 2 + thick5],
            [wallWidth / 2 + thick5, wallHeight / 2 + thick5]
          ],
          reversed: true
        },
        {
          points: [
            [-wallWidth / 2, -wallHeight / 2 + (wallHeight - goalHeight) / 2],
            [-wallWidth / 2 - thick5, -wallHeight / 2 + (wallHeight - goalHeight) / 2],
            [-wallWidth / 2 - thick5, -wallHeight / 2],
            [-wallWidth / 2, -wallHeight / 2]
          ],
          reversed: false
        },
        {
          points: [
            [wallWidth / 2, -wallHeight / 2 + (wallHeight - goalHeight) / 2],
            [wallWidth / 2 + thick5, -wallHeight / 2 + (wallHeight - goalHeight) / 2],
            [wallWidth / 2 + thick5, -wallHeight / 2],
            [wallWidth / 2, -wallHeight / 2]
          ],
          reversed: true
        },
        {
          points: [
            [-wallWidth / 2, wallHeight / 2 - (wallHeight - goalHeight) / 2],
            [-wallWidth / 2 - thick5, wallHeight / 2 - (wallHeight - goalHeight) / 2],
            [-wallWidth / 2 - thick5, wallHeight / 2],
            [-wallWidth / 2, wallHeight / 2]
          ],
          reversed: true
        },
        {
          points: [
            [wallWidth / 2, wallHeight / 2 - (wallHeight - goalHeight) / 2],
            [wallWidth / 2 + thick5, wallHeight / 2 - (wallHeight - goalHeight) / 2],
            [wallWidth / 2 + thick5, wallHeight / 2],
            [wallWidth / 2, wallHeight / 2]
          ],
          reversed: false
        }
      ];
      for (const rect of rects) {
        const vertices = rect.points.map(([x, y]) => new Vec2(x, y));
        if (rect.reversed) vertices.reverse();
        wallShape.SetAsArray(vertices);
        wallBody.CreateFixture(wallFixture);
      }
      const goalCircle = new CircleShape(thick8);
      const postFixture = new FixtureDef();
      postFixture.friction = POST_FRICTION;
      postFixture.restitution = POST_RESTITUTION;
      postFixture.filter.maskBits = POST_MASK;
      postFixture.shape = goalCircle;
      const postPositions = [
        [-wallWidth / 2, -wallHeight / 2 + (wallHeight - goalHeight) / 2],
        [wallWidth / 2, -wallHeight / 2 + (wallHeight - goalHeight) / 2],
        [-wallWidth / 2, wallHeight / 2 - (wallHeight - goalHeight) / 2],
        [wallWidth / 2, wallHeight / 2 - (wallHeight - goalHeight) / 2]
      ];
      for (const [x, y] of postPositions) {
        goalCircle.SetLocalPosition(new Vec2(x, y));
        wallBody.CreateFixture(postFixture);
      }
      wallBody.SetUserData({ type: "wall" });
      const ballDef = new BodyDef();
      ballDef.type = Body.b2_dynamicBody;
      ballDef.position.Set(state.ball.x, state.ball.y);
      const ballBody = world.CreateBody(ballDef);
      const ballFixture = new FixtureDef();
      ballFixture.shape = new CircleShape(BALL_RADIUS);
      ballFixture.restitution = BALL_RESTITUTION;
      ballFixture.density = BALL_MASS / (Math.PI * BALL_RADIUS * BALL_RADIUS);
      ballFixture.friction = 0;
      ballFixture.filter.categoryBits = BALL_CATEGORY;
      ballBody.CreateFixture(ballFixture);
      ballBody.SetLinearVelocity(new Vec2(state.ball.xv, state.ball.yv));
      ballBody.SetUserData({ type: "ball" });
      ballBody.SetFixedRotation(true);
      ballBody.SetLinearDamping(BALL_DAMPING);
      ballBody.SetBullet(true);
      const playersLeft = /* @__PURE__ */ new Set();
      if (state.playersLeft) {
        for (const entry of state.playersLeft) {
          playersLeft.add(entry);
          for (let index = 0; index < state.players.length; index++) {
            if (state.players[index]?.id === entry) playersLeft.add(index);
          }
        }
      }
      const playerBodies = /* @__PURE__ */ new Map();
      const playerKickReady = /* @__PURE__ */ new Map();
      for (let index = 0; index < state.discs.length; index++) {
        const disc = state.discs[index];
        if (!disc) continue;
        if (playersLeft.has(index)) continue;
        const playerDef = new BodyDef();
        playerDef.type = Body.b2_dynamicBody;
        playerDef.position.Set(disc.x, disc.y);
        playerDef.fixedRotation = true;
        playerDef.linearDamping = PLAYER_DAMPING;
        playerDef.linearVelocity.x = disc.xv;
        playerDef.linearVelocity.y = disc.yv;
        playerDef.bullet = true;
        const playerBody = world.CreateBody(playerDef);
        const playerShape = new CircleShape();
        playerShape.SetRadius(PLAYER_RADIUS);
        const playerFixture = new FixtureDef();
        playerFixture.shape = playerShape;
        playerFixture.friction = 0;
        playerFixture.restitution = PLAYER_RESTITUTION;
        playerFixture.density = PLAYER_MASS / (Math.PI * PLAYER_RADIUS * PLAYER_RADIUS);
        playerFixture.filter.categoryBits = PLAYER_CATEGORY;
        playerBody.CreateFixture(playerFixture);
        playerBody.SetUserData({ type: "disc", arrayID: index });
        playerBodies.set(index, playerBody);
        playerKickReady.set(index, disc.kickReady);
      }
      if (state.ftu === -1) {
        for (const [index, input] of inputs) {
          const playerBody = playerBodies.get(index);
          if (!playerBody) continue;
          const force = new Vec2(0, 0);
          if (input.left) force.x = -MOVE_FORCE;
          else if (input.right) force.x = MOVE_FORCE;
          if (input.up) force.y = -MOVE_FORCE;
          else if (input.down) force.y = MOVE_FORCE;
          if (input.action) force.Multiply(ACTION_SLOWDOWN);
          if (input.action2) {
            force.x = 0;
            force.y = 0;
          }
          playerBody.ApplyForce(force, playerBody.GetWorldCenter());
          let kickReady = playerKickReady.get(index);
          if (input.action && kickReady) {
            const playerPos = playerBody.GetPosition().Copy();
            playerPos.Subtract(ballBody.GetPosition());
            const length = Math.abs(playerPos.Length());
            if (length < BALL_RADIUS + PLAYER_RADIUS + KICK_REACH_EXTRA) {
              const ballImpulse = playerPos.Copy().GetNegative();
              const mod = length / KICK_IMPULSE;
              ballImpulse.x = ballImpulse.x / mod;
              ballImpulse.y = ballImpulse.y / mod;
              ballBody.ApplyImpulse(ballImpulse, ballBody.GetPosition());
              kickReady = false;
              soundsThisStep.push({ i: "footKick", v: 1, f: KICK_SOUND_FRAMES });
            }
          }
          if (!input.action) kickReady = true;
          playerKickReady.set(index, kickReady);
        }
      }
      if (state.ftu === -1) {
        world.Step(1 / STEP_DURATION, VELOCITY_ITERATIONS, POSITION_ITERATIONS);
      }
      world.ClearForces();
      for (const [index, playerBody] of playerBodies) {
        const position = playerBody.GetPosition();
        const velocity = playerBody.GetLinearVelocity();
        if (position.x < 0 + PLAYER_RADIUS) {
          position.x = 0 + PLAYER_RADIUS;
          velocity.x = 0;
        }
        if (position.x > PITCH_WIDTH / ppm - PLAYER_RADIUS) {
          position.x = PITCH_WIDTH / ppm - PLAYER_RADIUS;
          velocity.x = 0;
        }
        if (position.y < 0 + PLAYER_RADIUS) {
          position.y = 0 + PLAYER_RADIUS;
          velocity.y = 0;
        }
        if (position.y > PITCH_HEIGHT / ppm - PLAYER_RADIUS) {
          position.y = PITCH_HEIGHT / ppm - PLAYER_RADIUS;
          velocity.y = 0;
        }
      }
      const scores = state.scores.slice();
      let lscr = state.lscr;
      let isGoal = false;
      if (state.ftu === -1 && state.fte === -1) {
        const ballX = ballBody.GetPosition().x;
        if (ballX < (state.borderThickness + state.borderThicknessXInner) / ppm) {
          scores[2]++;
          lscr = 2;
          isGoal = true;
          soundsThisStep.push({ i: "footGoal", v: 1, p: "l", f: GOAL_SOUND_FRAMES });
        }
        if (ballX > (PITCH_WIDTH - state.borderThickness - state.borderThicknessXInner) / ppm) {
          scores[3]++;
          lscr = 3;
          isGoal = true;
          soundsThisStep.push({ i: "footGoal", v: 1, p: "r", f: GOAL_SOUND_FRAMES });
        }
      }
      const sts = [];
      for (const sound of state.sts) {
        if (sound.f > 0) {
          const decayed = { i: sound.i, f: sound.f - 1 };
          if (sound.v !== void 0) decayed.v = sound.v;
          if (sound.p !== void 0) decayed.p = sound.p;
          if (sound.pl !== void 0)
            decayed.pl = sound.pl;
          sts.push(Object.freeze(decayed));
        }
      }
      for (const sound of soundsThisStep) sts.push(Object.freeze({ ...sound }));
      const discs = [];
      for (const [index, playerBody] of playerBodies) {
        discs[index] = Object.freeze({
          x: playerBody.GetPosition().x,
          y: playerBody.GetPosition().y,
          xv: playerBody.GetLinearVelocity().x,
          yv: playerBody.GetLinearVelocity().y,
          team: state.discs[index].team,
          kickReady: playerKickReady.get(index)
        });
      }
      let newStep = {
        scores,
        goalHeight: state.goalHeight,
        borderThickness: state.borderThickness,
        borderThicknessXInner: state.borderThicknessXInner,
        borderThicknessYInner: state.borderThicknessYInner,
        ppm: state.ppm,
        lscr,
        seed: state.seed,
        ni: false,
        sts: Object.freeze(sts),
        // Native C19 filter (readable ~3075628): the output players table drops
        // entries whose id is in playersLeft. The disc table already omits them
        // (no body was created).
        players: state.playersLeft ? state.players.map(
          (player) => player !== void 0 && state.playersLeft.includes(player.id) ? void 0 : player
        ) : state.players,
        ball: Object.freeze({
          x: ballBody.GetPosition().x,
          y: ballBody.GetPosition().y,
          xv: ballBody.GetLinearVelocity().x,
          yv: ballBody.GetLinearVelocity().y
        }),
        discs: Object.freeze(discs),
        fte: isGoal ? GOAL_FREEZE : Math.max(-1, state.fte - 1),
        ftu: Math.max(-1, state.ftu - 1)
      };
      if (state.fte === 0) {
        const surviving = newStep.players;
        const reset = createFootballState(surviving, state.seed);
        newStep = Object.freeze({
          ...reset,
          scores,
          ...state.rc === void 0 ? {} : { rc: (state.rc ?? 0) + 1 }
        });
      }
      newStep = Object.freeze(newStep);
      world.DestroyBody(ballBody);
      for (const playerBody of playerBodies.values()) world.DestroyBody(playerBody);
      world.DestroyBody(wallBody);
      return newStep;
    }
    return {
      step,
      dispose() {
        if (disposed) return;
        disposed = true;
        soundsThisStep = [];
        world.novakReset();
        world = null;
      }
    };
  }

  // src/core/native-spawns.ts
  function invalid5(reason) {
    throw new Error(`Invalid native spawn input: ${reason}`);
  }
  function finite4(value, label) {
    if (typeof value !== "number" || !Number.isFinite(value)) invalid5(`${label} must be finite`);
    return value;
  }
  function integer4(value, label) {
    if (typeof value !== "number" || !Number.isSafeInteger(value)) invalid5(`${label} must be a safe integer`);
    return value;
  }
  function boolean3(value, label) {
    if (typeof value !== "boolean") invalid5(`${label} must be boolean`);
    return value;
  }
  function own3(value, key, label) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === void 0 || !("value" in descriptor)) invalid5(`${label}.${key} must be an own data property`);
    return descriptor.value;
  }
  function record3(value, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) invalid5(`${label} must be a plain object`);
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) invalid5(`${label} must be a plain object`);
    return value;
  }
  var SPAWN_FIELDS = /* @__PURE__ */ new Set(["x", "y", "xv", "yv", "priority", "ffa", "red", "blue", "green", "yellow", "n"]);
  var PLAYER_FIELDS = /* @__PURE__ */ new Set([
    "id",
    "team",
    "spectator",
    "name",
    "color",
    "balance",
    "userName",
    "level",
    "ready",
    "avatar",
    "guest"
  ]);
  function validateSpawn(value, index) {
    const raw = record3(value, `spawns[${index}]`);
    for (const key of Reflect.ownKeys(raw))
      if (typeof key !== "string" || !SPAWN_FIELDS.has(key))
        invalid5(`spawns[${index}] has unsupported field ${String(key)}`);
    const spawn = {
      x: finite4(own3(raw, "x", `spawns[${index}]`), `spawns[${index}].x`),
      y: finite4(own3(raw, "y", `spawns[${index}]`), `spawns[${index}].y`),
      xv: finite4(own3(raw, "xv", `spawns[${index}]`), `spawns[${index}].xv`),
      yv: finite4(own3(raw, "yv", `spawns[${index}]`), `spawns[${index}].yv`),
      priority: integer4(own3(raw, "priority", `spawns[${index}]`), `spawns[${index}].priority`),
      ffa: boolean3(own3(raw, "ffa", `spawns[${index}]`), `spawns[${index}].ffa`),
      red: boolean3(own3(raw, "red", `spawns[${index}]`), `spawns[${index}].red`),
      blue: boolean3(own3(raw, "blue", `spawns[${index}]`), `spawns[${index}].blue`),
      green: boolean3(own3(raw, "green", `spawns[${index}]`), `spawns[${index}].green`),
      yellow: boolean3(own3(raw, "yellow", `spawns[${index}]`), `spawns[${index}].yellow`)
    };
    return Object.freeze(spawn);
  }
  function validateNativeSpawns(value) {
    if (!Array.isArray(value) || value.length === 0 || value.length > 1024)
      invalid5("spawns must be a nonempty array with at most 1024 entries");
    const result = [];
    for (let index = 0; index < value.length; index++)
      result.push(validateSpawn(own3(value, String(index), "spawns"), index));
    return Object.freeze(result);
  }
  function validatePlayers(value) {
    if (!Array.isArray(value) || value.length > 1024) invalid5("players must be an array with at most 1024 entries");
    const seen = /* @__PURE__ */ new Set();
    const players = [];
    for (let index = 0; index < value.length; index++) {
      const raw = record3(own3(value, String(index), "players"), `players[${index}]`);
      for (const key of Reflect.ownKeys(raw))
        if (typeof key !== "string" || !PLAYER_FIELDS.has(key))
          invalid5(`players[${index}] has unsupported field ${String(key)}`);
      const id = integer4(own3(raw, "id", `players[${index}]`), `players[${index}].id`);
      if (id < 0 || id > 4294967295) invalid5(`players[${index}].id must be in [0, 4294967295]`);
      if (seen.has(id)) invalid5(`duplicate player ID ${id}`);
      seen.add(id);
      const team = integer4(own3(raw, "team", `players[${index}]`), `players[${index}].team`);
      if (team < 0 || team > 5) invalid5(`players[${index}].team must be in [0, 5]`);
      const spectator = Object.prototype.hasOwnProperty.call(raw, "spectator") ? own3(raw, "spectator", `players[${index}]`) : false;
      if (typeof spectator !== "boolean") invalid5(`players[${index}].spectator must be boolean`);
      players.push(Object.freeze({ id, team, spectator }));
    }
    return Object.freeze(players);
  }
  function eligible(spawn, team, hasGreen, hasYellow) {
    if (team === 0) return false;
    if (team === 1) return spawn.ffa;
    if (team === 2) return spawn.red;
    if (team === 3) return spawn.blue;
    if (team === 4) return hasGreen ? spawn.green : spawn.red;
    return hasYellow ? spawn.yellow : spawn.blue;
  }
  function dealNativeSpawns(input) {
    const raw = record3(input, "input");
    const spawns = validateNativeSpawns(own3(raw, "spawns", "input"));
    const players = validatePlayers(own3(raw, "players", "input"));
    let seed = integer4(own3(raw, "seed", "input"), "seed");
    if (seed < 0 || seed > 4294967295) invalid5("seed must be in [0, 4294967295]");
    const teamsEnabled = Object.prototype.hasOwnProperty.call(raw, "teamsEnabled") ? own3(raw, "teamsEnabled", "input") : false;
    if (typeof teamsEnabled !== "boolean") invalid5("teamsEnabled must be boolean");
    const hasGreen = spawns.some((spawn) => spawn.green);
    const hasYellow = spawns.some((spawn) => spawn.yellow);
    const ranked = spawns.map((spawn, spawnIndex) => {
      seed = seed * 7 % 101;
      return { spawn, spawnIndex, priority: spawn.priority + seed % 10 / 10 };
    }).sort((a, b) => b.priority - a.priority || a.spawnIndex - b.spawnIndex);
    const pending = players.filter(
      (player) => !player.spectator && (!teamsEnabled || player.team >= 2) && spawns.some((spawn) => eligible(spawn, player.team, hasGreen, hasYellow))
    ).map((player) => player.id);
    if (pending.length === 0) throw new Error("Unsupported native static arena: no active player has an eligible spawn");
    const chosen = /* @__PURE__ */ new Map();
    while (pending.length > 0) {
      const before = pending.length;
      for (const entry of ranked) {
        if (pending.length === 0) break;
        const candidates = pending.filter(
          (id) => eligible(entry.spawn, players.find((player) => player.id === id).team, hasGreen, hasYellow)
        );
        if (candidates.length === 0) continue;
        let choice;
        do {
          seed = seed * 7 % 101;
          choice = candidates[Math.floor(seed % 10 / 9 * candidates.length)];
        } while (choice === void 0);
        chosen.set(
          choice,
          Object.freeze({
            playerId: choice,
            spawnIndex: entry.spawnIndex,
            x: entry.spawn.x,
            y: entry.spawn.y,
            xv: entry.spawn.xv,
            yv: entry.spawn.yv
          })
        );
        pending.splice(pending.indexOf(choice), 1);
      }
      if (pending.length === before) throw new Error("Invalid native spawn input: dealing made no progress");
    }
    const assignments = players.filter((player) => chosen.has(player.id)).map((player) => chosen.get(player.id));
    return Object.freeze({ seed, assignments: Object.freeze(assignments) });
  }

  // src/core/native-session.ts
  var SESSION_CHECKPOINTS = /* @__PURE__ */ new WeakMap();
  function registerSessionCheckpointHandlers(session, handlers) {
    SESSION_CHECKPOINTS.set(session, handlers);
  }
  function saveNativeSessionCheckpoint(session) {
    const handler = SESSION_CHECKPOINTS.get(session);
    return handler ? handler.save() : null;
  }
  function restoreNativeSessionCheckpoint(session, checkpoint) {
    const handler = SESSION_CHECKPOINTS.get(session);
    if (!handler || checkpoint === null || checkpoint === void 0) return false;
    handler.restore(checkpoint);
    return true;
  }
  var OPTION_FIELDS2 = /* @__PURE__ */ new Set([
    "arena",
    "players",
    "seed",
    "teamsEnabled",
    "roundsToWin",
    "countdownTicks",
    "physicsFactory",
    "dynamicWorldFactory",
    "mode"
  ]);
  var ARENA_FIELDS = /* @__PURE__ */ new Set(["ppm", "settings", "spawns", "platforms", "capZones", "name", "metadata", "physics"]);
  var CAP_ZONE_FIELDS = /* @__PURE__ */ new Set(["ty", "l", "i", "n"]);
  var SETTINGS_FIELDS = /* @__PURE__ */ new Set(["respawn", "noCollision", "fly", "quality"]);
  var PLATFORM_FIELDS = /* @__PURE__ */ new Set([
    "id",
    "bodyId",
    "shape",
    "x",
    "y",
    "width",
    "height",
    "radius",
    "vertices",
    "angle",
    "color",
    "friction",
    "restitution",
    "lethal",
    "bodyX",
    "bodyY",
    "bodyAngle",
    "localX",
    "localY",
    "localAngle"
  ]);
  var CANONICAL_DECIMAL_ID3 = /^(?:0|[1-9][0-9]*)$/;
  var MAX_ID2 = 4294967295;
  var MAX_PLAYERS = 1024;
  function invalid6(reason) {
    throw new Error(`Invalid native session input: ${reason}`);
  }
  function unsupported(reason) {
    throw new Error(`Unsupported native session feature: ${reason}`);
  }
  function own4(value, key, label) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === void 0 || !("value" in descriptor)) invalid6(`${label}.${key} must be an own data property`);
    return descriptor.value;
  }
  function record4(value, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) invalid6(`${label} must be a plain object`);
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) invalid6(`${label} must be a plain object`);
    if (Object.getOwnPropertySymbols(value).length > 0) invalid6(`${label} must not have symbol fields`);
    return value;
  }
  function fields2(value, allowed, label) {
    for (const key of Reflect.ownKeys(value))
      if (typeof key !== "string" || !allowed.has(key)) invalid6(`${label} has unsupported field ${String(key)}`);
  }
  function finite5(value, label) {
    if (typeof value !== "number" || !Number.isFinite(value)) invalid6(`${label} must be finite`);
    return value;
  }
  function integer5(value, label) {
    if (typeof value !== "number" || !Number.isSafeInteger(value)) invalid6(`${label} must be a safe integer`);
    return value;
  }
  function boolean4(value, label) {
    if (typeof value !== "boolean") invalid6(`${label} must be boolean`);
    return value;
  }
  function freeze(value) {
    return Object.freeze(value);
  }
  function clonePlayers(players) {
    return players.map((player) => player === void 0 ? void 0 : freeze({ ...player }));
  }
  function cloneDiscs(discs) {
    const output = [];
    for (const disc of discs) if (disc !== void 0) output[disc.id] = freeze({ ...disc });
    return output;
  }
  function cloneScores(scores) {
    return scores.slice();
  }
  function freezePhysics(physics) {
    for (const collection of [physics.shapes, physics.fixtures, physics.bodies, physics.joints]) {
      for (const entry of collection) if (entry) freeze(entry);
      freeze(collection);
    }
    for (const body of physics.bodies)
      if (body) {
        freeze(body.s);
        freeze(body.p);
        freeze(body.lv);
        freeze(body.cf);
        freeze(body.fz);
        freeze(body.fx);
      }
    for (const shape of physics.shapes)
      if (shape) {
        freeze(shape.c);
        if (shape.type === "po") freeze(shape.v.map(freeze));
      }
    for (const joint of physics.joints)
      if (joint) {
        freeze(joint.d);
        if (joint.type === "rv" || joint.type === "p" || joint.type === "d") {
          freeze(joint.aa);
          freeze(joint.ab);
        }
        if (joint.type === "p") freeze(joint.axa);
      }
    freeze(physics.bro);
    freeze(physics.ss.map(freeze));
    return freeze(physics);
  }
  function cloneDeaths(deaths) {
    return deaths.map((death) => freeze({ ...death }));
  }
  function hasOwnName(value, key) {
    return Object.prototype.hasOwnProperty.call(value, key);
  }
  function validateArena(value) {
    const raw = record4(value, "arena");
    fields2(raw, ARENA_FIELDS, "arena");
    if (Object.prototype.hasOwnProperty.call(raw, "v") || Object.prototype.hasOwnProperty.call(raw, "mapData"))
      unsupported("authored maps and legacy MapDef must be normalized by native-map-state before creating a session");
    const ppm = finite5(own4(raw, "ppm", "arena"), "arena.ppm");
    if (ppm < 2 || ppm > 300) invalid6("arena.ppm must be in [2, 300]");
    const rawSettings = record4(own4(raw, "settings", "arena"), "arena.settings");
    fields2(rawSettings, SETTINGS_FIELDS, "arena.settings");
    const quality = own4(rawSettings, "quality", "arena.settings");
    if (quality !== 1 && quality !== 2) invalid6("arena.settings.quality must be 1 or 2");
    const settings = freeze({
      respawn: boolean4(own4(rawSettings, "respawn", "arena.settings"), "arena.settings.respawn"),
      noCollision: boolean4(own4(rawSettings, "noCollision", "arena.settings"), "arena.settings.noCollision"),
      fly: boolean4(own4(rawSettings, "fly", "arena.settings"), "arena.settings.fly"),
      quality
    });
    if (Object.prototype.hasOwnProperty.call(raw, "capZones") && !Array.isArray(own4(raw, "capZones", "arena")))
      invalid6("arena.capZones must be an array");
    const rawCapZones = Object.prototype.hasOwnProperty.call(raw, "capZones") ? own4(raw, "capZones", "arena") : [];
    const dynamic = Object.prototype.hasOwnProperty.call(raw, "physics");
    if (dynamic) {
      if (Object.prototype.hasOwnProperty.call(raw, "platforms") && own4(raw, "platforms", "arena").length > 0)
        unsupported("dynamic arenas must step normalized physics, not a separate static platform world");
      const rawPhysics = record4(own4(raw, "physics", "arena"), "arena.physics");
      if (!hasOwnName(rawPhysics, "ppm") || typeof rawPhysics.ppm !== "number")
        unsupported("native physics states must be normalized in world units before creating a session");
      const physics = normalizeNativeMap({ physics: rawPhysics }, { authored: false });
      const capZones = rawCapZones.map((entry, index) => {
        const zone = record4(own4(rawCapZones, String(index), "arena.capZones"), `arena.capZones[${index}]`);
        fields2(zone, CAP_ZONE_FIELDS, `arena.capZones[${index}]`);
        const ty = integer5(own4(zone, "ty", `arena.capZones[${index}]`), `arena.capZones[${index}].ty`);
        if (ty < 1 || ty > 5) invalid6(`arena.capZones[${index}].ty must be in [1, 5]`);
        const seconds = finite5(own4(zone, "l", `arena.capZones[${index}]`), `arena.capZones[${index}].l`);
        if (seconds < 0) invalid6(`arena.capZones[${index}].l must be nonnegative`);
        const fixture = integer5(own4(zone, "i", `arena.capZones[${index}]`), `arena.capZones[${index}].i`);
        if (hasOwnName(zone, "n") && typeof own4(zone, "n", `arena.capZones[${index}]`) !== "string")
          invalid6(`arena.capZones[${index}].n must be a string`);
        return freeze({ ty, l: seconds, i: fixture, ...hasOwnName(zone, "n") ? { n: zone.n } : {} });
      });
      return freeze({
        ppm,
        settings,
        spawns: validateNativeSpawns(own4(raw, "spawns", "arena")),
        physics,
        capZones: freeze(capZones)
      });
    }
    if (rawCapZones.length > 0) unsupported("cap zones and instant goals require normalized dynamic map physics");
    const spawns = validateNativeSpawns(own4(raw, "spawns", "arena"));
    const rawPlatforms = own4(raw, "platforms", "arena");
    if (!Array.isArray(rawPlatforms) || rawPlatforms.length > 4096)
      invalid6("arena.platforms must be an array with at most 4096 entries");
    const platformIds = /* @__PURE__ */ new Set();
    const bodyTransforms = /* @__PURE__ */ new Map();
    const platforms = rawPlatforms.map((entry, index) => {
      const platform = record4(entry, `arena.platforms[${index}]`);
      fields2(platform, PLATFORM_FIELDS, `arena.platforms[${index}]`);
      const id = integer5(own4(platform, "id", `arena.platforms[${index}]`), `arena.platforms[${index}].id`);
      const bodyId = integer5(own4(platform, "bodyId", `arena.platforms[${index}]`), `arena.platforms[${index}].bodyId`);
      if (id < 0 || bodyId < 0 || platformIds.has(id))
        invalid6(`arena.platforms[${index}] has a negative or duplicate fixture ID`);
      platformIds.add(id);
      const shape = own4(platform, "shape", `arena.platforms[${index}]`);
      if (shape !== "box" && shape !== "circle" && shape !== "polygon")
        invalid6(`arena.platforms[${index}].shape is unsupported`);
      const base = {
        id,
        bodyId,
        shape,
        x: finite5(own4(platform, "x", `arena.platforms[${index}]`), `arena.platforms[${index}].x`),
        y: finite5(own4(platform, "y", `arena.platforms[${index}]`), `arena.platforms[${index}].y`),
        angle: finite5(own4(platform, "angle", `arena.platforms[${index}]`), `arena.platforms[${index}].angle`),
        color: finite5(own4(platform, "color", `arena.platforms[${index}]`), `arena.platforms[${index}].color`),
        friction: finite5(own4(platform, "friction", `arena.platforms[${index}]`), `arena.platforms[${index}].friction`),
        restitution: finite5(
          own4(platform, "restitution", `arena.platforms[${index}]`),
          `arena.platforms[${index}].restitution`
        ),
        lethal: boolean4(own4(platform, "lethal", `arena.platforms[${index}]`), `arena.platforms[${index}].lethal`)
      };
      const transformNames = ["bodyX", "bodyY", "bodyAngle", "localX", "localY", "localAngle"];
      const transformCount = transformNames.filter((name) => Object.prototype.hasOwnProperty.call(platform, name)).length;
      if (transformCount !== 0 && transformCount !== transformNames.length)
        invalid6(`arena.platforms[${index}] must provide all static transforms or none`);
      const transforms = {};
      for (const name of transformNames)
        if (transformCount)
          transforms[name] = finite5(
            own4(platform, name, `arena.platforms[${index}]`),
            `arena.platforms[${index}].${name}`
          );
      const bodyTransform = transformCount ? [transforms.bodyX, transforms.bodyY, transforms.bodyAngle] : [base.x, base.y, base.angle];
      const previousTransform = bodyTransforms.get(bodyId);
      if (previousTransform && previousTransform.some((value2, component) => value2 !== bodyTransform[component])) {
        invalid6(`arena.platforms[${index}] disagrees with the static transform for shared body ${bodyId}`);
      }
      bodyTransforms.set(bodyId, bodyTransform);
      const shapeData = shape === "box" ? {
        width: finite5(own4(platform, "width", `arena.platforms[${index}]`), `arena.platforms[${index}].width`),
        height: finite5(own4(platform, "height", `arena.platforms[${index}]`), `arena.platforms[${index}].height`)
      } : shape === "circle" ? {
        radius: finite5(own4(platform, "radius", `arena.platforms[${index}]`), `arena.platforms[${index}].radius`)
      } : {
        vertices: own4(platform, "vertices", `arena.platforms[${index}]`).map(
          (point2, pointIndex) => {
            if (!Array.isArray(point2) || point2.length !== 2)
              invalid6(`arena.platforms[${index}].vertices[${pointIndex}] must be a two-number array`);
            return freeze([
              finite5(point2[0], `arena.platforms[${index}].vertices[${pointIndex}][0]`),
              finite5(point2[1], `arena.platforms[${index}].vertices[${pointIndex}][1]`)
            ]);
          }
        )
      };
      if (shapeData.width !== void 0 && shapeData.height !== void 0 && (shapeData.width <= 0 || shapeData.height <= 0))
        invalid6(`arena.platforms[${index}] dimensions must be positive`);
      if (shapeData.radius !== void 0 && shapeData.radius <= 0)
        invalid6(`arena.platforms[${index}].radius must be positive`);
      return freeze({ ...base, ...shapeData, ...transforms });
    });
    return freeze({ ppm, settings, spawns, platforms: freeze(platforms), capZones: freeze([]) });
  }
  function validateRoster(value) {
    if (!Array.isArray(value) || value.length === 0 || value.length > MAX_PLAYERS)
      invalid6("players must contain 1..1024 dense entries");
    const seen = /* @__PURE__ */ new Set();
    const players = [];
    for (let index = 0; index < value.length; index++) {
      const raw = record4(own4(value, String(index), "players"), `players[${index}]`);
      const id = integer5(own4(raw, "id", `players[${index}]`), `players[${index}].id`);
      const team = integer5(own4(raw, "team", `players[${index}]`), `players[${index}].team`);
      if (id < 0 || id > MAX_ID2 || seen.has(id)) invalid6(`players[${index}].id must be unique and in [0, ${MAX_ID2}]`);
      seen.add(id);
      if (team < 0 || team > 5) invalid6(`players[${index}].team must be in [0, 5]`);
      if (Object.prototype.hasOwnProperty.call(raw, "spectator") && typeof own4(raw, "spectator", `players[${index}]`) !== "boolean")
        invalid6(`players[${index}].spectator must be boolean`);
      players.push(freeze({ ...raw, id, team }));
    }
    return freeze(players);
  }
  function deathFromPhysics(id, disc, cause, ppm, pose) {
    const m = cause === "out-of-world" ? 4 : cause === "capture" ? 3 : cause === "lethal-contact" || cause === "arrow" ? 1 : -1;
    if (m === -1) invalid6(`unknown physics death cause ${String(cause)}`);
    if (!disc && (pose.x === void 0 || pose.y === void 0 || pose.xv === void 0 || pose.yv === void 0))
      invalid6(`physics eliminated disc ${id} without preserving its pre-death body state`);
    let x = pose.x ?? disc.x, y = pose.y ?? disc.y, xv = pose.xv ?? disc.xv, yv = pose.yv ?? disc.yv;
    if (m === 4) {
      const minX = 1 / ppm, minY = 1 / ppm;
      const maxX = 729 / ppm, maxY = 499 / ppm;
      const bodyX = x, bodyY = y;
      x = Math.min(Math.max(bodyX, minX), maxX);
      y = Math.min(Math.max(bodyY, minY), maxY);
      let angle;
      if (x === minX && y === maxY) angle = -Math.PI / 4 + 0.25;
      else if (x === maxX && y === maxY) angle = -3 * Math.PI / 4 - 0.25;
      else angle = safeATan2(y - bodyY, x - bodyX);
      xv = safeCos(angle) * 20;
      yv = safeSin(angle) * 20;
    }
    return freeze({ i: id, x, y, xv, yv, f: 0, m });
  }
  function staticArenaToDynamicArena(arena) {
    const shapes = [];
    const fixtures = [];
    const bodies = [];
    const bro = [];
    const bodyIndexById = /* @__PURE__ */ new Map();
    for (let i = 0; i < arena.platforms.length; i++) {
      const p = arena.platforms[i];
      let bodyIdx = bodyIndexById.get(p.bodyId);
      if (bodyIdx === void 0) {
        bodyIdx = bodies.length;
        bodyIndexById.set(p.bodyId, bodyIdx);
        bro.push(bodyIdx);
        bodies.push({
          s: {
            type: "s",
            n: `static-${p.bodyId}`,
            fric: p.friction,
            fricp: false,
            re: p.restitution,
            de: 1,
            ld: 0,
            ad: 0,
            fr: false,
            bu: false,
            f_c: 1,
            f_p: true,
            f_1: true,
            f_2: true,
            f_3: true,
            f_4: true
          },
          p: [p.bodyX ?? p.x, p.bodyY ?? p.y],
          a: p.bodyAngle ?? 0,
          lv: [0, 0],
          av: 0,
          cf: { x: 0, y: 0, w: true, ct: 0 },
          fz: { on: false, x: 0, y: 0, d: false, p: false, a: false, t: 0, cf: 0 },
          fx: []
        });
      }
      const body = bodies[bodyIdx];
      const localC = p.localX !== void 0 || p.localY !== void 0 ? [p.localX ?? 0, p.localY ?? 0] : [p.x - body.p[0], p.y - body.p[1]];
      const localA = p.localAngle ?? p.angle - body.a;
      const shapeIdx = shapes.length;
      if (p.shape === "circle") {
        shapes.push({ type: "ci", r: p.radius ?? 0, c: localC, a: 0, sk: false });
      } else if (p.shape === "polygon") {
        shapes.push({
          type: "po",
          v: (p.vertices ?? []).map(([vx, vy]) => [vx, vy]),
          c: localC,
          a: localA,
          s: 1,
          sk: false
        });
      } else {
        shapes.push({ type: "bx", w: p.width ?? 0, h: p.height ?? 0, c: localC, a: localA, sk: false });
      }
      const fxIdx = fixtures.length;
      fixtures.push({
        sh: shapeIdx,
        n: `fx-${i}`,
        fr: p.friction,
        fp: false,
        re: p.restitution,
        de: null,
        f: 0,
        d: p.lethal,
        np: false,
        ng: p.noGrapple ?? false,
        ig: p.innerGrapple ?? false
      });
      body.fx.push(fxIdx);
    }
    return freeze({
      ppm: arena.ppm,
      settings: freeze({ ...arena.settings }),
      spawns: validateNativeSpawns(arena.spawns),
      physics: freezePhysics({
        ppm: arena.ppm,
        bro,
        shapes,
        fixtures,
        bodies,
        joints: [],
        ss: []
      }),
      capZones: freeze([])
    });
  }
  function createNativeSession(options) {
    const rawOptions = record4(options, "options");
    fields2(rawOptions, OPTION_FIELDS2, "options");
    const arena = validateArena(own4(rawOptions, "arena", "options"));
    const players = validateRoster(own4(rawOptions, "players", "options"));
    const initialSeed = integer5(own4(rawOptions, "seed", "options"), "seed");
    if (initialSeed < 0 || initialSeed > MAX_ID2) invalid6(`seed must be in [0, ${MAX_ID2}]`);
    const teamsEnabled = Object.prototype.hasOwnProperty.call(rawOptions, "teamsEnabled") ? boolean4(own4(rawOptions, "teamsEnabled", "options"), "teamsEnabled") : false;
    const roundsToWin = Object.prototype.hasOwnProperty.call(rawOptions, "roundsToWin") ? integer5(own4(rawOptions, "roundsToWin", "options"), "roundsToWin") : 3;
    if (!(roundsToWin >= 1 && roundsToWin <= 9 || roundsToWin === 999)) invalid6("roundsToWin must be in [1, 9] or 999");
    const countdownTicks = Object.prototype.hasOwnProperty.call(rawOptions, "countdownTicks") ? integer5(own4(rawOptions, "countdownTicks", "options"), "countdownTicks") : 90;
    if (countdownTicks !== 5 && countdownTicks !== 60 && countdownTicks !== 90)
      invalid6("countdownTicks must be a native testing/fast/default value: 5, 60 or 90");
    const hasExplicitPhysicsFactory = Object.prototype.hasOwnProperty.call(rawOptions, "physicsFactory");
    const factory = hasExplicitPhysicsFactory ? own4(rawOptions, "physicsFactory", "options") : createClassicPhysics;
    if (typeof factory !== "function") invalid6("physicsFactory must be a function");
    const dynamicFactory = Object.prototype.hasOwnProperty.call(rawOptions, "dynamicWorldFactory") ? own4(rawOptions, "dynamicWorldFactory", "options") : createNativeClassicWorld;
    if (typeof dynamicFactory !== "function") invalid6("dynamicWorldFactory must be a function");
    const sessionMode = Object.prototype.hasOwnProperty.call(rawOptions, "mode") ? own4(rawOptions, "mode", "options") : "b";
    if (sessionMode !== "b" && sessionMode !== "sp" && sessionMode !== "bs" && sessionMode !== "ar" && sessionMode !== "ard")
      invalid6("mode must be b, sp, bs, ar or ard for the unified dynamic world");
    const dynamicSessionMode = sessionMode;
    const rawDynamicArena = "physics" in arena ? arena : null;
    if (rawDynamicArena && hasExplicitPhysicsFactory)
      unsupported("dynamic arenas use one NativeClassicWorld, not a separate ClassicPhysics solver");
    const dynamicArena = rawDynamicArena ?? (!hasExplicitPhysicsFactory ? staticArenaToDynamicArena(arena) : null);
    const roster = [];
    const teams = [];
    const balances = [];
    for (const player of players) {
      roster[player.id] = player;
      teams[player.id] = player.team;
      const balance = Object.prototype.hasOwnProperty.call(player, "balance") ? player.balance : 0;
      if (balance !== void 0 && (!Number.isInteger(balance) || balance < -100 || balance > 100))
        invalid6(`player ${player.id}.balance must be in [-100, 100]`);
      balances[player.id] = balance ?? 0;
    }
    const active = players.filter(
      (player) => !player.spectator && player.team >= 1 && (!teamsEnabled || player.team >= 2)
    );
    if (active.length === 0) invalid6("at least one active non-spectator player is required");
    if (teamsEnabled && new Set(active.map((player) => player.team)).size < 2)
      invalid6("team matches require at least two teams");
    const scores = [];
    if (teamsEnabled) for (const player of active) scores[player.team] = 0;
    else for (const player of players) scores[player.id] = 0;
    let roundSeed = initialSeed;
    let seed = initialSeed;
    let discs = [];
    let platforms = arena.platforms ?? [];
    let mapPhysics = dynamicArena ? cloneNativeMapPhysics(dynamicArena.physics) : null;
    let capZones = [];
    let projectiles = [];
    let deaths = [];
    let ftu = countdownTicks;
    let fte = -1;
    let rl = 0;
    let rc = 0;
    let tick = 0;
    let lastScorer = -1;
    let roundResult = null;
    let lastRoundResult = null;
    let matchComplete = false;
    let disposed = false;
    let events = freeze({
      deaths: freeze([]),
      respawns: freeze([]),
      roundResult: null,
      lastRoundResult: null,
      newRound: false,
      capZoneContacts: freeze([]),
      capZoneTeamGoals: freeze([])
    });
    function planRound(initial) {
      const plan = dealNativeSpawns({ spawns: arena.spawns, players, seed: roundSeed, teamsEnabled });
      seed = plan.seed;
      const initialEnergy = dynamicSessionMode === "ar" ? 750 : dynamicSessionMode === "ard" ? 500 : 1e3;
      discs = plan.assignments.map((assignment) => ({
        id: assignment.playerId,
        x: assignment.x,
        y: assignment.y,
        xv: assignment.xv,
        yv: assignment.yv,
        sx: assignment.x,
        sy: assignment.y,
        sxv: assignment.xv,
        syv: assignment.yv,
        angle: 0,
        angularVelocity: 0,
        radius: 1,
        energy: initialEnergy,
        heavy: false,
        alive: true,
        lhid: -1,
        lht: 0,
        ni: false,
        ds: 0,
        da: 270,
        vt: 0
      }));
      if (discs.length === 0) unsupported("arena cannot spawn any active roster member");
      platforms = arena.platforms ?? [];
      if (dynamicArena) {
        mapPhysics = cloneNativeMapPhysics(dynamicArena.physics);
        mapPhysics.ftu = initial ? countdownTicks : 90;
        capZones = createNativeClassicCapZones(dynamicArena.capZones, mapPhysics);
      }
      projectiles = [];
      deaths = [];
      ftu = initial ? countdownTicks : 90;
      fte = -1;
      rl = 0;
      roundResult = null;
      if (initial) lastRoundResult = null;
    }
    planRound(true);
    const physics = dynamicArena ? null : factory();
    const dynamicWorld = dynamicArena ? dynamicFactory() : null;
    if (physics && (typeof physics.stepWorld !== "function" || typeof physics.dispose !== "function")) {
      physics.dispose?.();
      invalid6("physicsFactory must return a ClassicPhysics implementation");
    }
    if (dynamicWorld && (typeof dynamicWorld.step !== "function" || typeof dynamicWorld.dispose !== "function")) {
      dynamicWorld.dispose?.();
      invalid6("dynamicWorldFactory must return a NativeClassicWorld implementation");
    }
    const physicsTeams = Array.from(
      { length: players.reduce((max, player) => Math.max(max, player.id), 0) + 1 },
      (_, id) => teams[id] ?? 1
    );
    const physicsBalances = Array.from({ length: physicsTeams.length }, (_, id) => balances[id] ?? 0);
    function snapshot() {
      const result = roundResult === null ? null : freeze({ ...roundResult });
      return freeze({
        tick,
        roundTick: rl,
        seed,
        ftu,
        fte,
        rl,
        rc,
        lscr: lastScorer,
        winner: result?.winner ?? null,
        draw: result?.draw ?? false,
        scores: freeze(cloneScores(scores)),
        players: freeze(clonePlayers(roster)),
        discs: freeze(cloneDiscs(discs)),
        platforms: freeze(platforms.map((platform) => freeze({ ...platform }))),
        ...mapPhysics ? {
          physics: freezePhysics(cloneNativeMapPhysics(mapPhysics)),
          capZones: freeze(capZones.map((zone) => freeze({ ...zone }))),
          ...dynamicSessionMode === "ar" || dynamicSessionMode === "ard" ? { projectiles: freeze(projectiles.map((p) => p === void 0 ? void 0 : freeze({ ...p }))) } : {}
        } : {},
        discDeaths: freeze(cloneDeaths(deaths)),
        phase: fte >= 0 ? "round-result" : ftu === -1 ? "active" : "countdown",
        matchComplete,
        roundResult: result,
        lastRoundResult: lastRoundResult === null ? null : freeze({ ...lastRoundResult })
      });
    }
    function assertActive() {
      if (disposed) throw new Error("Native session has been disposed");
    }
    function completeRound(entryDiscs) {
      const survivors = [];
      let lastWinner = -1;
      let lastTeam = -1;
      const survivingTeams = /* @__PURE__ */ new Set();
      for (const disc of discs) {
        if (!disc.alive) continue;
        survivors.push(disc);
        lastWinner = disc.id;
        lastTeam = teams[disc.id] ?? 1;
        survivingTeams.add(lastTeam);
      }
      const initialCount = entryDiscs.length;
      let gameEnd = false;
      let win = false;
      let winner = -1;
      if (!teamsEnabled) {
        if (survivors.length === 1 && initialCount > 1) {
          gameEnd = true;
          win = true;
          winner = lastWinner;
        } else if (survivors.length === 0 && initialCount === 1) gameEnd = true;
        else if (survivors.length === 0 && initialCount > 1) gameEnd = true;
      } else {
        const initialTeams = new Set(entryDiscs.map((disc) => teams[disc.id] ?? 1));
        if (survivingTeams.size === 1 && initialTeams.size > 1) {
          gameEnd = true;
          win = true;
          winner = lastTeam;
        } else if (survivingTeams.size === 0 && initialTeams.size === 1) gameEnd = true;
        else if (survivingTeams.size === 0 && initialTeams.size > 1) gameEnd = true;
      }
      if (!gameEnd || fte >= 0) return;
      if (win) {
        scores[winner] = (scores[winner] ?? 0) + 1;
        lastScorer = winner;
      } else lastScorer = -1;
      fte = 90;
      roundResult = freeze({ winner: win ? winner : null, draw: !win, score: win ? scores[winner] ?? null : null });
      lastRoundResult = roundResult;
      if (win && (scores[winner] ?? 0) >= roundsToWin) matchComplete = true;
    }
    function advance(inputs) {
      if (matchComplete) return;
      if (fte === 0) {
        rc++;
        roundSeed = seed;
        planRound(false);
        tick++;
        events = freeze({
          deaths: freeze([]),
          respawns: freeze([]),
          roundResult: null,
          lastRoundResult: lastRoundResult === null ? null : freeze({ ...lastRoundResult }),
          newRound: true,
          capZoneContacts: freeze([]),
          capZoneTeamGoals: freeze([])
        });
        return;
      }
      const entryFtu = ftu;
      const normalized = {};
      const inputRecord = record4(inputs, "inputs");
      for (const key of Object.getOwnPropertyNames(inputRecord)) {
        if (!CANONICAL_DECIMAL_ID3.test(key))
          invalid6(`inputs key ${JSON.stringify(key)} is not a canonical decimal player ID`);
        const id = Number(key);
        if (!roster[id]) invalid6(`inputs contains unknown player ${key}`);
        const value = own4(inputRecord, key, "inputs");
        const maxValue = dynamicSessionMode === "sp" || dynamicSessionMode === "ar" || dynamicSessionMode === "ard" ? 63 : 31;
        if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > maxValue)
          invalid6(`inputs[${key}] must be an integer in [0, ${maxValue}]`);
      }
      if (matchComplete) return;
      const previousDiscs = discs;
      const live = previousDiscs.filter((disc) => disc.alive);
      const known = new Set(live.map((disc) => disc.id));
      for (const key of Object.getOwnPropertyNames(inputRecord)) {
        const id = Number(key);
        if (known.has(id)) normalized[id] = own4(inputRecord, key, "inputs");
      }
      for (const id of known) normalized[id] ?? (normalized[id] = 0);
      let backendDeaths;
      let capZoneContacts = [];
      let capZoneTeamGoals = [];
      if (dynamicWorld && mapPhysics) {
        const sparseDiscs = [];
        for (const disc of live) sparseDiscs[disc.id] = disc;
        mapPhysics.ftu = entryFtu;
        const world = dynamicWorld.step(
          mapPhysics,
          sparseDiscs,
          normalized,
          {
            fly: arena.settings.fly,
            noCollision: arena.settings.noCollision,
            quality: arena.settings.quality,
            simulate: entryFtu === -1,
            balances: physicsBalances,
            teams: physicsTeams,
            teamCollision: teamsEnabled,
            mode: dynamicSessionMode,
            respawn: arena.settings.respawn,
            radialBounds: true,
            knownPlayerIds: active.map((player) => player.id)
          },
          {
            capZones,
            ...dynamicSessionMode === "ar" || dynamicSessionMode === "ard" ? { projectiles } : {}
          }
        );
        mapPhysics = world.physics;
        capZones = world.capZones.map((zone) => ({ ...zone }));
        projectiles = dynamicSessionMode === "ar" || dynamicSessionMode === "ard" ? (world.projectiles ?? []).map((p) => p === void 0 ? void 0 : { ...p }) : [];
        discs = world.discs.filter((disc) => disc !== void 0).map((disc) => ({ ...disc }));
        backendDeaths = world.deaths;
        capZoneContacts = world.capZoneContacts.map((contact) => ({ ...contact }));
        capZoneTeamGoals = world.capZoneTeamGoals.map((goal) => ({ ...goal }));
      } else {
        const world = physics.stepWorld(
          previousDiscs.filter((disc) => disc.alive),
          platforms,
          normalized,
          {
            fly: arena.settings.fly,
            noCollision: arena.settings.noCollision,
            quality: arena.settings.quality,
            simulate: entryFtu === -1,
            balances: physicsBalances,
            teams: physicsTeams,
            teamCollision: teamsEnabled,
            mode: "b",
            respawn: arena.settings.respawn,
            ppm: arena.ppm
          }
        );
        if (world.capZoneContacts?.length || world.capZoneTeamGoals?.length)
          unsupported("static physics emitted cap-zone events for an arena validated without cap zones");
        discs = world.discs.map((disc) => ({ ...disc }));
        platforms = world.platforms;
        backendDeaths = world.deaths ?? [];
      }
      const deathRecords = backendDeaths.map((death) => {
        const disc = discs.find((entry) => entry.id === death.id);
        return deathFromPhysics(death.id, disc, death.cause, arena.ppm, death);
      });
      if (arena.settings.respawn && !dynamicWorld) {
        const causes = new Map(backendDeaths.map((death) => [death.id, death.cause]));
        discs = discs.map((disc) => {
          const cause = causes.get(disc.id);
          if (cause === void 0 || cause === "capture") return disc;
          return { ...disc, x: disc.sx, y: disc.sy, xv: disc.sxv, yv: disc.syv, alive: true, ni: true };
        });
      }
      deaths = deaths.filter((death) => death.f <= 90).map((death) => freeze({ ...death, f: death.f + 1 })).concat(deathRecords);
      ftu = entryFtu > -1 ? entryFtu - 1 : entryFtu;
      rl++;
      tick++;
      if (fte >= 0) fte--;
      else completeRound(previousDiscs);
      const respawns = discs.filter((disc) => disc.ni).map((disc) => disc.id);
      events = freeze({
        deaths: freeze(deathRecords),
        respawns: freeze(respawns),
        roundResult: fte === 90 && roundResult !== null ? freeze({ ...roundResult }) : null,
        lastRoundResult: lastRoundResult === null ? null : freeze({ ...lastRoundResult }),
        newRound: false,
        capZoneContacts: freeze(capZoneContacts.map(freeze)),
        capZoneTeamGoals: freeze(capZoneTeamGoals.map(freeze))
      });
    }
    function stepWithEvents(inputs = {}) {
      assertActive();
      advance(inputs);
      return freeze({ state: snapshot(), events });
    }
    const handle = freeze({
      getState: snapshot,
      getEvents: () => events,
      step(inputs = {}) {
        return stepWithEvents(inputs).state;
      },
      stepWithEvents,
      dispose() {
        if (disposed) return;
        physics?.dispose();
        dynamicWorld?.dispose();
        discs = [];
        platforms = [];
        mapPhysics = null;
        capZones = [];
        projectiles = [];
        deaths = [];
        disposed = true;
      }
    });
    registerSessionCheckpointHandlers(handle, {
      save() {
        assertActive();
        return {
          roundSeed,
          seed,
          discs: discs.map((d) => ({
            ...d,
            ...d.swing ? { swing: { b: d.swing.b, p: [d.swing.p[0], d.swing.p[1]], l: d.swing.l } } : {}
          })),
          platforms: platforms.map((p) => ({ ...p })),
          mapPhysics: mapPhysics ? cloneNativeMapPhysics(mapPhysics) : null,
          capZones: capZones.map((z) => ({ ...z })),
          projectiles: projectiles.map((p) => p === void 0 ? void 0 : { ...p }),
          deaths: deaths.map((d) => ({ ...d })),
          ftu,
          fte,
          rl,
          rc,
          tick,
          lastScorer,
          scores: scores.slice(),
          roundResult: roundResult === null ? null : { ...roundResult },
          lastRoundResult: lastRoundResult === null ? null : { ...lastRoundResult },
          matchComplete,
          events
        };
      },
      restore(rawCp) {
        assertActive();
        const cp = rawCp;
        roundSeed = cp.roundSeed;
        seed = cp.seed;
        discs = cp.discs.map((d) => ({
          ...d,
          ...d.swing ? { swing: { b: d.swing.b, p: [d.swing.p[0], d.swing.p[1]], l: d.swing.l } } : {}
        }));
        platforms = cp.platforms;
        mapPhysics = cp.mapPhysics ? cloneNativeMapPhysics(cp.mapPhysics) : null;
        capZones = cp.capZones.map((z) => ({ ...z }));
        projectiles = cp.projectiles.map((p) => p === void 0 ? void 0 : { ...p });
        deaths = cp.deaths.map((d) => freeze({ ...d }));
        ftu = cp.ftu;
        fte = cp.fte;
        rl = cp.rl;
        rc = cp.rc;
        tick = cp.tick;
        lastScorer = cp.lastScorer;
        scores.length = 0;
        for (let i = 0; i < cp.scores.length; i++) scores[i] = cp.scores[i];
        roundResult = cp.roundResult === null ? null : freeze({ ...cp.roundResult });
        lastRoundResult = cp.lastRoundResult === null ? null : freeze({ ...cp.lastRoundResult });
        matchComplete = cp.matchComplete;
        events = cp.events;
      }
    });
    return handle;
  }

  // src/core/native-football-session.ts
  var OPTION_FIELDS3 = /* @__PURE__ */ new Set(["players", "seed", "roundsToWin"]);
  var CANONICAL_DECIMAL_ID4 = /^(?:0|[1-9][0-9]*)$/;
  var MAX_ID3 = 4294967295;
  function invalid7(reason) {
    throw new Error(`Invalid native football session input: ${reason}`);
  }
  function isRecord3(value) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }
  function ownData3(value, key, label) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === void 0 || !("value" in descriptor)) invalid7(`${label}.${key} must be an own data property`);
    return descriptor.value;
  }
  function integer6(value, label) {
    if (typeof value !== "number" || !Number.isSafeInteger(value)) invalid7(`${label} must be a safe integer`);
    return value;
  }
  function validatePlayers2(value) {
    if (!Array.isArray(value) || value.length === 0 || value.length > 1024)
      invalid7("players must contain 1..1024 dense entries");
    const seen = /* @__PURE__ */ new Set();
    const players = [];
    for (let index = 0; index < value.length; index++) {
      const raw = isRecord3(value[index]) ? value[index] : null;
      if (!raw) invalid7(`players[${index}] must be a plain object`);
      const id = integer6(ownData3(raw, "id", `players[${index}]`), `players[${index}].id`);
      const team = integer6(ownData3(raw, "team", `players[${index}]`), `players[${index}].team`);
      if (id < 0 || id > MAX_ID3 || seen.has(id)) invalid7(`players[${index}].id must be unique and in [0, ${MAX_ID3}]`);
      seen.add(id);
      if (team !== 2 && team !== 3) invalid7(`players[${index}].team must be 2 or 3 (native football teams)`);
      if (Object.prototype.hasOwnProperty.call(raw, "spectator") && typeof ownData3(raw, "spectator", `players[${index}]`) !== "boolean") {
        invalid7(`players[${index}].spectator must be boolean`);
      }
      players.push(Object.freeze({ ...raw, id, team }));
    }
    const team2 = players.filter((player) => player.team === 2 && !player.spectator).length;
    const team3 = players.filter((player) => player.team === 3 && !player.spectator).length;
    if (team2 === 0 || team3 === 0)
      invalid7("native football requires at least one non-spectator on each of team 2 and team 3");
    return Object.freeze(players);
  }
  function createNativeFootballSession(options) {
    if (!isRecord3(options)) invalid7("options must be a plain object");
    for (const key of Reflect.ownKeys(options)) {
      if (typeof key !== "string" || !OPTION_FIELDS3.has(key)) invalid7(`options has unsupported field ${String(key)}`);
    }
    const players = validatePlayers2(ownData3(options, "players", "options"));
    const seed = integer6(ownData3(options, "seed", "options"), "options.seed");
    if (seed < 0 || seed > MAX_ID3) invalid7(`options.seed must be in [0, ${MAX_ID3}]`);
    const roundsToWin = Object.prototype.hasOwnProperty.call(options, "roundsToWin") ? integer6(ownData3(options, "roundsToWin", "options"), "options.roundsToWin") : 3;
    if (!(roundsToWin >= 1 && roundsToWin <= 9 || roundsToWin === 999))
      invalid7("options.roundsToWin must be in [1, 9] or 999");
    const physics = createFootballPhysics();
    const roster = [];
    for (const player of players) roster[player.id] = player;
    const sparsePlayers = [];
    for (let index = 0; index < players.length; index++) sparsePlayers[index] = players[index];
    let state = createFootballState(sparsePlayers, seed);
    let tick = 0;
    let matchComplete = false;
    let lastRoundResult = null;
    let disposed = false;
    function snapshot() {
      const roundResult = lastRoundResult === null ? null : Object.freeze({ ...lastRoundResult });
      return Object.freeze({
        tick,
        roundTick: tick,
        seed: state.seed,
        ftu: state.ftu,
        fte: state.fte,
        rl: tick,
        rc: state.rc ?? 0,
        lscr: state.lscr,
        winner: matchComplete ? state.lscr : null,
        draw: false,
        scores: Object.freeze([void 0, void 0, state.scores[2], state.scores[3]]),
        players: Object.freeze(roster.map((player) => player === void 0 ? void 0 : Object.freeze({ ...player }))),
        discs: Object.freeze(
          state.discs.map(
            (disc, index) => disc === void 0 ? void 0 : Object.freeze({
              // Football discs are indexed by player array position; the public disc
              // id is that slot's player id.
              id: state.players[index].id,
              x: disc.x,
              y: disc.y,
              xv: disc.xv,
              yv: disc.yv,
              angle: 0,
              angularVelocity: 0,
              radius: 1,
              energy: 1e3,
              heavy: false,
              alive: true,
              lhid: -1,
              lht: 0,
              ni: state.ni
            })
          )
        ),
        platforms: Object.freeze([]),
        discDeaths: Object.freeze([]),
        phase: state.fte >= 0 ? "round-result" : state.ftu === -1 ? "active" : "countdown",
        matchComplete,
        roundResult,
        lastRoundResult: roundResult,
        football: state
      });
    }
    function normalizeInputs(inputs) {
      const raw = inputs ?? {};
      if (!isRecord3(raw)) invalid7("inputs must be a plain object");
      if (Object.getOwnPropertySymbols(raw).length > 0) invalid7("inputs must not have symbol fields");
      const result = /* @__PURE__ */ new Map();
      for (const key of Object.getOwnPropertyNames(raw)) {
        if (!CANONICAL_DECIMAL_ID4.test(key))
          invalid7(`inputs key ${JSON.stringify(key)} is not a canonical decimal player ID`);
        const id = Number(key);
        if (!roster[id]) invalid7(`inputs contains unknown player ${key}`);
        const value = ownData3(raw, key, "inputs");
        if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 63)
          invalid7(`inputs[${key}] must be an integer in [0, 63]`);
        result.set(id, {
          left: (value & 1) !== 0,
          right: (value & 2) !== 0,
          up: (value & 4) !== 0,
          down: (value & 8) !== 0,
          action: (value & 16) !== 0,
          action2: (value & 32) !== 0
        });
      }
      for (const player of players) {
        if (!player.spectator && !result.has(player.id))
          result.set(player.id, { left: false, right: false, up: false, down: false, action: false, action2: false });
      }
      return result;
    }
    function stepWithEvents(inputs = {}) {
      if (disposed) throw new Error("Native football session has been disposed");
      if (matchComplete) {
        return Object.freeze({ state: snapshot(), events: emptyEvents() });
      }
      const normalized = normalizeInputs(inputs);
      const indexed = {};
      for (const [id, input] of normalized) {
        const index = players.findIndex((player) => player.id === id);
        if (index >= 0 && !players[index].spectator) indexed[index] = input;
      }
      const previousLscr = state.lscr;
      const previousRc = state.rc ?? 0;
      state = physics.step(state, indexed);
      tick++;
      let goalResult = null;
      if (state.lscr !== previousLscr && (state.lscr === 2 || state.lscr === 3)) {
        goalResult = Object.freeze({ winner: state.lscr, draw: false, score: state.scores[state.lscr] ?? null });
        lastRoundResult = goalResult;
      }
      if (!matchComplete && state.fte === 0 && ((state.scores[2] ?? 0) >= roundsToWin || (state.scores[3] ?? 0) >= roundsToWin)) {
        matchComplete = true;
      }
      const events = Object.freeze({
        deaths: Object.freeze([]),
        respawns: Object.freeze(state.ni ? players.map((player) => player.id) : []),
        roundResult: goalResult,
        lastRoundResult: lastRoundResult === null ? null : Object.freeze({ ...lastRoundResult }),
        newRound: (state.rc ?? 0) !== previousRc,
        capZoneContacts: Object.freeze([]),
        capZoneTeamGoals: Object.freeze([])
      });
      return Object.freeze({ state: snapshot(), events });
    }
    function emptyEvents() {
      return Object.freeze({
        deaths: Object.freeze([]),
        respawns: Object.freeze([]),
        roundResult: null,
        lastRoundResult: lastRoundResult === null ? null : Object.freeze({ ...lastRoundResult }),
        newRound: false,
        capZoneContacts: Object.freeze([]),
        capZoneTeamGoals: Object.freeze([])
      });
    }
    const handle = Object.freeze({
      getState: snapshot,
      getEvents: () => emptyEvents(),
      step(inputs = {}) {
        return stepWithEvents(inputs).state;
      },
      stepWithEvents,
      dispose() {
        if (disposed) return;
        disposed = true;
        physics.dispose();
      }
    });
    const cloneFootballState = (src) => ({
      ...src,
      discs: src.discs.map((d) => d === void 0 ? void 0 : { ...d }),
      ball: { ...src.ball },
      scores: src.scores.slice(),
      players: src.players.map((p) => p === void 0 ? void 0 : { ...p }),
      sts: src.sts.map((s) => ({ ...s })),
      ...src.playersLeft ? { playersLeft: src.playersLeft.slice() } : {}
    });
    registerSessionCheckpointHandlers(handle, {
      save: () => {
        if (disposed) throw new Error("Native football session has been disposed");
        return {
          state: cloneFootballState(state),
          tick,
          matchComplete,
          lastRoundResult: lastRoundResult === null ? null : { ...lastRoundResult }
        };
      },
      restore: (rawCp) => {
        if (disposed) throw new Error("Native football session has been disposed");
        const cp = rawCp;
        state = cloneFootballState(cp.state);
        tick = cp.tick;
        matchComplete = cp.matchComplete;
        lastRoundResult = cp.lastRoundResult === null ? null : Object.freeze({ ...cp.lastRoundResult });
      }
    });
    return handle;
  }

  // src/core/native-map-codec.ts
  var NATIVE_MAP_MIN_VERSION = 1;
  var NATIVE_MAP_MAX_VERSION = 15;
  var DEFAULT_MAX_NATIVE_MAP_BYTES = 16 * 1024 * 1024;
  var NativeMapCodecError = class extends Error {
    constructor(code, message, offset = null, path = null, cause) {
      super(message);
      this.code = code;
      this.offset = offset;
      this.path = path;
      this.name = "NativeMapCodecError";
      Object.setPrototypeOf(this, new.target.prototype);
      this.cause = cause;
    }
  };
  function fail2(code, message, offset = null, path = null, cause) {
    throw new NativeMapCodecError(code, message, offset, path, cause);
  }
  var NATIVE_MAP_PSON_DICTIONARY = Object.freeze([
    "physics",
    "shapes",
    "fixtures",
    "bodies",
    "bro",
    "joints",
    "ppm",
    "lights",
    "spawns",
    "lasers",
    "capZones",
    "type",
    "w",
    "h",
    "c",
    "a",
    "v",
    "l",
    "s",
    "sh",
    "fr",
    "re",
    "de",
    "sn",
    "fc",
    "fm",
    "f",
    "d",
    "n",
    "bg",
    "lv",
    "av",
    "ld",
    "ad",
    "fr",
    "bu",
    "cf",
    "rv",
    "p",
    "d",
    "bf",
    "ba",
    "bb",
    "aa",
    "ab",
    "axa",
    "dr",
    "em",
    "mmt",
    "mms",
    "ms",
    "ut",
    "lt",
    "New body",
    "Box Shape",
    "Circle Shape",
    "Polygon Shape",
    "EdgeChain Shape",
    "priority",
    "Light",
    "Laser",
    "Cap Zone",
    "BG Shape",
    "Background Layer",
    "Rotate Joint",
    "Slider Joint",
    "Rod Joint",
    "Gear Joint",
    "65535",
    "16777215"
  ]);
  function jsonFail(path, message, code = "MALFORMED_DATA") {
    return fail2(code, `${path}: ${message}`, null, path);
  }
  function jsonRecord(value, path) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return jsonFail(path, "must be an object");
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      return jsonFail(path, "must be a plain object");
    }
    return value;
  }
  function jsonOwn(raw, key, path) {
    const descriptor = Object.getOwnPropertyDescriptor(raw, key);
    if (!descriptor || !("value" in descriptor)) {
      return jsonFail(`${path}.${key}`, "must be a present own data property");
    }
    if (descriptor.value === void 0) {
      return jsonFail(`${path}.${key}`, "undefined is not native JSON data", "NON_JSON_VALUE");
    }
    return descriptor.value;
  }
  function jsonKeys(raw, required, optional, path) {
    for (const key of Object.keys(raw)) {
      if (!required.includes(key) && !optional.includes(key)) {
        jsonFail(`${path}.${key}`, "unknown native map field; refusing to discard it", "UNSUPPORTED_FEATURE");
      }
    }
    for (const key of required) {
      if (!Object.prototype.hasOwnProperty.call(raw, key)) jsonFail(`${path}.${key}`, "is required");
    }
  }
  function jsonNumber(value, path) {
    if (typeof value !== "number" || !Number.isFinite(value)) jsonFail(path, "must be a finite number");
    return value;
  }
  function jsonInteger(value, path) {
    if (!Number.isSafeInteger(value)) jsonFail(path, "must be a safe integer");
    return value;
  }
  function jsonInt16(value, path) {
    const result = jsonInteger(value, path);
    if (result < -32768 || result > 32767) jsonFail(path, "must fit the native signed int16 representation");
    return result;
  }
  function jsonInt32(value, path) {
    const result = jsonInteger(value, path);
    if (result < -2147483648 || result > 2147483647) jsonFail(path, "must fit the native signed int32 representation");
    return result;
  }
  function jsonUint32(value, path) {
    const result = jsonInteger(value, path);
    if (result < 0 || result > 4294967295) jsonFail(path, "must fit the native unsigned int32 representation");
    return result;
  }
  function jsonBoolean(value, path) {
    if (typeof value !== "boolean") jsonFail(path, "must be boolean");
    return value;
  }
  function jsonString(value, path) {
    if (typeof value !== "string") jsonFail(path, "must be a string");
    return value;
  }
  function jsonNullableNumber(value, path) {
    return value === null ? null : jsonNumber(value, path);
  }
  function jsonNullableBoolean(value, path) {
    return value === null ? null : jsonBoolean(value, path);
  }
  function jsonVector(value, path) {
    if (!Array.isArray(value) || value.length !== 2) jsonFail(path, "must be a two-number array");
    return [jsonNumber(jsonOwn(value, "0", path), `${path}[0]`), jsonNumber(jsonOwn(value, "1", path), `${path}[1]`)];
  }
  function jsonInt16Array(value, path) {
    if (!Array.isArray(value)) jsonFail(path, "must be an array");
    const result = [];
    for (let index = 0; index < value.length; index++) {
      result.push(jsonInt16(jsonOwn(value, String(index), path), `${path}[${index}]`));
    }
    return result;
  }
  function jsonStringArray(value, path) {
    if (!Array.isArray(value)) jsonFail(path, "must be an array");
    const result = [];
    for (let index = 0; index < value.length; index++) {
      result.push(jsonString(jsonOwn(value, String(index), path), `${path}[${index}]`));
    }
    return result;
  }
  function jsonSlots(value, path, convert) {
    if (!Array.isArray(value)) jsonFail(path, "must be an array");
    const result = new Array(value.length);
    for (let index = 0; index < value.length; index++) {
      if (!Object.prototype.hasOwnProperty.call(value, String(index))) continue;
      const entry = jsonOwn(value, String(index), path);
      result[index] = entry === null ? null : convert(entry, index);
    }
    return result;
  }
  function jsonShape(value, index) {
    const path = `physics.shapes[${index}]`;
    const raw = jsonRecord(value, path);
    const type = jsonOwn(raw, "type", path);
    if (type === "bx") {
      jsonKeys(raw, ["type", "w", "h", "c", "a", "sk"], [], path);
      return {
        type,
        w: jsonNumber(jsonOwn(raw, "w", path), `${path}.w`),
        h: jsonNumber(jsonOwn(raw, "h", path), `${path}.h`),
        c: jsonVector(jsonOwn(raw, "c", path), `${path}.c`),
        a: jsonNumber(jsonOwn(raw, "a", path), `${path}.a`),
        sk: jsonBoolean(jsonOwn(raw, "sk", path), `${path}.sk`)
      };
    }
    if (type === "ci") {
      jsonKeys(raw, ["type", "r", "c", "sk"], ["a"], path);
      const result = {
        type,
        r: jsonNumber(jsonOwn(raw, "r", path), `${path}.r`),
        c: jsonVector(jsonOwn(raw, "c", path), `${path}.c`),
        sk: jsonBoolean(jsonOwn(raw, "sk", path), `${path}.sk`)
      };
      if (Object.prototype.hasOwnProperty.call(raw, "a")) {
        result.a = jsonNumber(jsonOwn(raw, "a", path), `${path}.a`);
      }
      return result;
    }
    if (type === "po" || type === "ch") {
      jsonKeys(
        raw,
        type === "po" ? ["type", "v", "s", "a", "c"] : ["type", "v", "s", "a", "c", "l", "sk"],
        type === "po" ? ["sk"] : [],
        path
      );
      const verticesValue = jsonOwn(raw, "v", path);
      if (!Array.isArray(verticesValue)) jsonFail(`${path}.v`, "must be an array");
      const vertices = [];
      for (let i = 0; i < verticesValue.length; i++) {
        vertices.push(jsonVector(jsonOwn(verticesValue, String(i), `${path}.v`), `${path}.v[${i}]`));
      }
      const common = {
        v: vertices,
        s: jsonNumber(jsonOwn(raw, "s", path), `${path}.s`),
        a: jsonNumber(jsonOwn(raw, "a", path), `${path}.a`),
        c: jsonVector(jsonOwn(raw, "c", path), `${path}.c`)
      };
      if (type === "ch") {
        return {
          ...common,
          type,
          l: jsonBoolean(jsonOwn(raw, "l", path), `${path}.l`),
          sk: jsonBoolean(jsonOwn(raw, "sk", path), `${path}.sk`)
        };
      }
      const result = { type, ...common };
      if (Object.prototype.hasOwnProperty.call(raw, "sk")) {
        result.sk = jsonBoolean(jsonOwn(raw, "sk", path), `${path}.sk`);
      }
      return result;
    }
    return jsonFail(`${path}.type`, `unsupported native shape ${String(type)}`, "UNSUPPORTED_FEATURE");
  }
  function jsonFixture(value, index, featureGates, version) {
    const path = `physics.fixtures[${index}]`;
    const raw = jsonRecord(value, path);
    jsonKeys(raw, ["sh", "n", "fr", "fp", "re", "de", "f", "d", "np", "ng"], ["ig", "fs", "zp"], path);
    if (featureGates === "database-version" && version < 12 && Object.prototype.hasOwnProperty.call(raw, "ig")) {
      jsonFail(`${path}.ig`, "requires native database version 12 or newer", "UNSUPPORTED_FEATURE");
    }
    const result = {
      sh: jsonInt16(jsonOwn(raw, "sh", path), `${path}.sh`),
      n: jsonString(jsonOwn(raw, "n", path), `${path}.n`),
      fr: jsonNullableNumber(jsonOwn(raw, "fr", path), `${path}.fr`),
      fp: jsonNullableBoolean(jsonOwn(raw, "fp", path), `${path}.fp`),
      re: jsonNullableNumber(jsonOwn(raw, "re", path), `${path}.re`),
      de: jsonNullableNumber(jsonOwn(raw, "de", path), `${path}.de`),
      f: jsonUint32(jsonOwn(raw, "f", path), `${path}.f`),
      d: jsonBoolean(jsonOwn(raw, "d", path), `${path}.d`),
      np: jsonBoolean(jsonOwn(raw, "np", path), `${path}.np`),
      ng: jsonBoolean(jsonOwn(raw, "ng", path), `${path}.ng`)
    };
    if (Object.prototype.hasOwnProperty.call(raw, "fs")) result.fs = jsonString(jsonOwn(raw, "fs", path), `${path}.fs`);
    if (Object.prototype.hasOwnProperty.call(raw, "zp")) result.zp = jsonNumber(jsonOwn(raw, "zp", path), `${path}.zp`);
    if (Object.prototype.hasOwnProperty.call(raw, "ig")) {
      result.ig = jsonBoolean(jsonOwn(raw, "ig", path), `${path}.ig`);
    }
    return result;
  }
  function jsonBody(value, index, featureGates, version) {
    const path = `physics.bodies[${index}]`;
    const raw = jsonRecord(value, path);
    jsonKeys(raw, ["p", "a", "lv", "av", "cf", "fx", "fz", "s"], [], path);
    const cfRaw = jsonRecord(jsonOwn(raw, "cf", path), `${path}.cf`);
    jsonKeys(cfRaw, ["x", "y", "w", "ct"], [], `${path}.cf`);
    const fzRaw = jsonRecord(jsonOwn(raw, "fz", path), `${path}.fz`);
    jsonKeys(fzRaw, ["on", "x", "y", "d", "p", "a", "t", "cf"], [], `${path}.fz`);
    const sRaw = jsonRecord(jsonOwn(raw, "s", path), `${path}.s`);
    jsonKeys(
      sRaw,
      ["type", "n", "fric", "fricp", "re", "de", "ld", "ad", "fr", "bu", "f_c", "f_p", "f_1", "f_2", "f_3", "f_4"],
      [],
      `${path}.s`
    );
    const fz = {
      on: jsonBoolean(jsonOwn(fzRaw, "on", path), `${path}.fz.on`),
      x: jsonNumber(jsonOwn(fzRaw, "x", path), `${path}.fz.x`),
      y: jsonNumber(jsonOwn(fzRaw, "y", path), `${path}.fz.y`),
      d: jsonBoolean(jsonOwn(fzRaw, "d", path), `${path}.fz.d`),
      p: jsonBoolean(jsonOwn(fzRaw, "p", path), `${path}.fz.p`),
      a: jsonBoolean(jsonOwn(fzRaw, "a", path), `${path}.fz.a`),
      t: jsonInt16(jsonOwn(fzRaw, "t", path), `${path}.fz.t`),
      cf: jsonNumber(jsonOwn(fzRaw, "cf", path), `${path}.fz.cf`)
    };
    if (featureGates === "database-version" && version < 14 && fz.on)
      jsonFail(`${path}.fz.on`, "active force zones require version 14 or newer", "UNSUPPORTED_FEATURE");
    if (featureGates === "database-version" && version < 15 && fz.on && (fz.t !== 0 || fz.cf !== 0)) {
      jsonFail(`${path}.fz`, "force-zone countdown/coefficient require version 15", "UNSUPPORTED_FEATURE");
    }
    return {
      p: jsonVector(jsonOwn(raw, "p", path), `${path}.p`),
      a: jsonNumber(jsonOwn(raw, "a", path), `${path}.a`),
      lv: jsonVector(jsonOwn(raw, "lv", path), `${path}.lv`),
      av: jsonNumber(jsonOwn(raw, "av", path), `${path}.av`),
      cf: {
        x: jsonNumber(jsonOwn(cfRaw, "x", path), `${path}.cf.x`),
        y: jsonNumber(jsonOwn(cfRaw, "y", path), `${path}.cf.y`),
        w: jsonBoolean(jsonOwn(cfRaw, "w", path), `${path}.cf.w`),
        ct: jsonNumber(jsonOwn(cfRaw, "ct", path), `${path}.cf.ct`)
      },
      fx: jsonInt16Array(jsonOwn(raw, "fx", path), `${path}.fx`),
      fz,
      s: {
        type: jsonString(jsonOwn(sRaw, "type", path), `${path}.s.type`),
        n: jsonString(jsonOwn(sRaw, "n", path), `${path}.s.n`),
        fric: jsonNumber(jsonOwn(sRaw, "fric", path), `${path}.s.fric`),
        fricp: jsonBoolean(jsonOwn(sRaw, "fricp", path), `${path}.s.fricp`),
        re: jsonNumber(jsonOwn(sRaw, "re", path), `${path}.s.re`),
        de: jsonNumber(jsonOwn(sRaw, "de", path), `${path}.s.de`),
        ld: jsonNumber(jsonOwn(sRaw, "ld", path), `${path}.s.ld`),
        ad: jsonNumber(jsonOwn(sRaw, "ad", path), `${path}.s.ad`),
        fr: jsonBoolean(jsonOwn(sRaw, "fr", path), `${path}.s.fr`),
        bu: jsonBoolean(jsonOwn(sRaw, "bu", path), `${path}.s.bu`),
        f_c: jsonInt16(jsonOwn(sRaw, "f_c", path), `${path}.s.f_c`),
        f_p: jsonBoolean(jsonOwn(sRaw, "f_p", path), `${path}.s.f_p`),
        f_1: jsonBoolean(jsonOwn(sRaw, "f_1", path), `${path}.s.f_1`),
        f_2: jsonBoolean(jsonOwn(sRaw, "f_2", path), `${path}.s.f_2`),
        f_3: jsonBoolean(jsonOwn(sRaw, "f_3", path), `${path}.s.f_3`),
        f_4: jsonBoolean(jsonOwn(sRaw, "f_4", path), `${path}.s.f_4`)
      }
    };
  }
  function jsonSpawn(value, index) {
    const path = `spawns[${index}]`;
    const raw = jsonRecord(value, path);
    jsonKeys(raw, ["x", "y", "xv", "yv", "priority", "r", "f", "b", "gr", "ye", "n"], [], path);
    return {
      x: jsonNumber(jsonOwn(raw, "x", path), `${path}.x`),
      y: jsonNumber(jsonOwn(raw, "y", path), `${path}.y`),
      xv: jsonNumber(jsonOwn(raw, "xv", path), `${path}.xv`),
      yv: jsonNumber(jsonOwn(raw, "yv", path), `${path}.yv`),
      priority: jsonInt16(jsonOwn(raw, "priority", path), `${path}.priority`),
      r: jsonBoolean(jsonOwn(raw, "r", path), `${path}.r`),
      f: jsonBoolean(jsonOwn(raw, "f", path), `${path}.f`),
      b: jsonBoolean(jsonOwn(raw, "b", path), `${path}.b`),
      gr: jsonBoolean(jsonOwn(raw, "gr", path), `${path}.gr`),
      ye: jsonBoolean(jsonOwn(raw, "ye", path), `${path}.ye`),
      n: jsonString(jsonOwn(raw, "n", path), `${path}.n`)
    };
  }
  function jsonCapZone(value, index) {
    const path = `capZones[${index}]`;
    const raw = jsonRecord(value, path);
    jsonKeys(raw, ["n", "ty", "l", "i"], [], path);
    return {
      n: jsonString(jsonOwn(raw, "n", path), `${path}.n`),
      ty: jsonInt16(jsonOwn(raw, "ty", path), `${path}.ty`),
      l: jsonNumber(jsonOwn(raw, "l", path), `${path}.l`),
      i: jsonInt16(jsonOwn(raw, "i", path), `${path}.i`)
    };
  }
  function jsonJointCommon(raw, path, optionalDl = false) {
    const dRaw = jsonRecord(jsonOwn(raw, "d", path), `${path}.d`);
    return {
      ba: jsonInt16(jsonOwn(raw, "ba", path), `${path}.ba`),
      bb: jsonInt16(jsonOwn(raw, "bb", path), `${path}.bb`),
      d: {
        cc: jsonBoolean(jsonOwn(dRaw, "cc", path), `${path}.d.cc`),
        bf: jsonNumber(jsonOwn(dRaw, "bf", path), `${path}.d.bf`),
        dl: optionalDl && !Object.prototype.hasOwnProperty.call(dRaw, "dl") ? true : jsonBoolean(jsonOwn(dRaw, "dl", path), `${path}.d.dl`)
      }
    };
  }
  function jsonJoint(value, index) {
    const path = `physics.joints[${index}]`;
    const raw = jsonRecord(value, path);
    const type = jsonOwn(raw, "type", path);
    if (type === "g") {
      jsonKeys(raw, ["type", "n", "ja", "jb", "r"], [], path);
      return {
        type,
        n: jsonString(jsonOwn(raw, "n", path), `${path}.n`),
        ja: jsonInt16(jsonOwn(raw, "ja", path), `${path}.ja`),
        jb: jsonInt16(jsonOwn(raw, "jb", path), `${path}.jb`),
        r: jsonNumber(jsonOwn(raw, "r", path), `${path}.r`)
      };
    }
    if (type !== "rv" && type !== "d" && type !== "lpj" && type !== "lsj" && type !== "p") {
      return jsonFail(`${path}.type`, `unsupported native joint ${String(type)}`, "UNSUPPORTED_FEATURE");
    }
    const dRaw = jsonRecord(jsonOwn(raw, "d", path), `${path}.d`);
    const common = jsonJointCommon(raw, path, type === "p");
    if (type === "p") {
      jsonKeys(raw, ["type", "d", "ba", "bb", "aa", "ab", "axa"], ["n"], path);
      jsonKeys(dRaw, ["el", "lt", "ut", "em", "mmf", "ms", "cc", "bf", "cd"], ["dl"], `${path}.d`);
      const result = {
        type,
        d: {
          ...common.d,
          el: jsonBoolean(jsonOwn(dRaw, "el", path), `${path}.d.el`),
          lt: jsonNumber(jsonOwn(dRaw, "lt", path), `${path}.d.lt`),
          ut: jsonNumber(jsonOwn(dRaw, "ut", path), `${path}.d.ut`),
          em: jsonBoolean(jsonOwn(dRaw, "em", path), `${path}.d.em`),
          mmf: jsonNumber(jsonOwn(dRaw, "mmf", path), `${path}.d.mmf`),
          ms: jsonNumber(jsonOwn(dRaw, "ms", path), `${path}.d.ms`),
          cd: jsonBoolean(jsonOwn(dRaw, "cd", path), `${path}.d.cd`)
        },
        ba: common.ba,
        bb: common.bb,
        aa: jsonVector(jsonOwn(raw, "aa", path), `${path}.aa`),
        ab: jsonVector(jsonOwn(raw, "ab", path), `${path}.ab`),
        axa: jsonVector(jsonOwn(raw, "axa", path), `${path}.axa`)
      };
      if (Object.prototype.hasOwnProperty.call(raw, "n")) result.n = jsonString(jsonOwn(raw, "n", path), `${path}.n`);
      if (!Object.prototype.hasOwnProperty.call(dRaw, "dl")) delete result.d.dl;
      return result;
    }
    if (type === "rv") {
      jsonKeys(raw, ["type", "d", "ba", "bb", "aa"], ["n"], path);
      jsonKeys(dRaw, ["la", "ua", "mmt", "ms", "el", "em", "cc", "bf", "dl"], [], `${path}.d`);
      return jsonJointLabel(
        raw,
        {
          ...common,
          type,
          d: {
            ...common.d,
            la: jsonNumber(jsonOwn(dRaw, "la", path), `${path}.d.la`),
            ua: jsonNumber(jsonOwn(dRaw, "ua", path), `${path}.d.ua`),
            mmt: jsonNumber(jsonOwn(dRaw, "mmt", path), `${path}.d.mmt`),
            ms: jsonNumber(jsonOwn(dRaw, "ms", path), `${path}.d.ms`),
            el: jsonBoolean(jsonOwn(dRaw, "el", path), `${path}.d.el`),
            em: jsonBoolean(jsonOwn(dRaw, "em", path), `${path}.d.em`)
          },
          aa: jsonVector(jsonOwn(raw, "aa", path), `${path}.aa`)
        },
        path
      );
    }
    if (type === "d") {
      jsonKeys(raw, ["type", "d", "ba", "bb", "aa", "ab"], ["n"], path);
      jsonKeys(dRaw, ["fh", "dr", "cc", "bf", "dl"], [], `${path}.d`);
      return jsonJointLabel(
        raw,
        {
          ...common,
          type,
          d: {
            ...common.d,
            fh: jsonNumber(jsonOwn(dRaw, "fh", path), `${path}.d.fh`),
            dr: jsonNumber(jsonOwn(dRaw, "dr", path), `${path}.d.dr`)
          },
          aa: jsonVector(jsonOwn(raw, "aa", path), `${path}.aa`),
          ab: jsonVector(jsonOwn(raw, "ab", path), `${path}.ab`)
        },
        path
      );
    }
    if (type === "lpj") {
      jsonKeys(raw, ["type", "d", "ba", "bb", "pax", "pay", "pa", "pf", "pl", "pu", "plen", "pms"], ["n"], path);
      jsonKeys(dRaw, ["cc", "bf", "dl"], [], `${path}.d`);
      return jsonJointLabel(
        raw,
        {
          ...common,
          type,
          pax: jsonNumber(jsonOwn(raw, "pax", path), `${path}.pax`),
          pay: jsonNumber(jsonOwn(raw, "pay", path), `${path}.pay`),
          pa: jsonNumber(jsonOwn(raw, "pa", path), `${path}.pa`),
          pf: jsonNumber(jsonOwn(raw, "pf", path), `${path}.pf`),
          pl: jsonNumber(jsonOwn(raw, "pl", path), `${path}.pl`),
          pu: jsonNumber(jsonOwn(raw, "pu", path), `${path}.pu`),
          plen: jsonNumber(jsonOwn(raw, "plen", path), `${path}.plen`),
          pms: jsonNumber(jsonOwn(raw, "pms", path), `${path}.pms`)
        },
        path
      );
    }
    jsonKeys(raw, ["type", "d", "ba", "bb", "sax", "say", "sf", "slen"], ["n"], path);
    jsonKeys(dRaw, ["cc", "bf", "dl"], [], `${path}.d`);
    return jsonJointLabel(
      raw,
      {
        ...common,
        type,
        sax: jsonNumber(jsonOwn(raw, "sax", path), `${path}.sax`),
        say: jsonNumber(jsonOwn(raw, "say", path), `${path}.say`),
        sf: jsonNumber(jsonOwn(raw, "sf", path), `${path}.sf`),
        slen: jsonNumber(jsonOwn(raw, "slen", path), `${path}.slen`)
      },
      path
    );
  }
  function jsonJointLabel(raw, result, path) {
    if (Object.prototype.hasOwnProperty.call(raw, "n")) result.n = jsonString(jsonOwn(raw, "n", path), `${path}.n`);
    return result;
  }
  function validateNativeMapJson(value, options = {}) {
    const featureGates = options.featureGates ?? "database-version";
    if (featureGates !== "database-version" && featureGates !== "native-json") {
      fail2("INVALID_OPTIONS", "featureGates must be database-version or native-json", null, "featureGates");
    }
    const root = jsonRecord(value, "map");
    jsonKeys(root, ["v", "s", "physics", "spawns", "capZones", "m"], [], "map");
    const version = jsonInteger(jsonOwn(root, "v", "map"), "v");
    if (version < NATIVE_MAP_MIN_VERSION || version > NATIVE_MAP_MAX_VERSION) {
      jsonFail("v", `unsupported native map version ${version}`, "UNSUPPORTED_VERSION");
    }
    const sRaw = jsonRecord(jsonOwn(root, "s", "map"), "s");
    jsonKeys(sRaw, ["re", "nc", "pq", "gd", "fl"], [], "s");
    const s = {
      re: jsonBoolean(jsonOwn(sRaw, "re", "s"), "s.re"),
      nc: jsonBoolean(jsonOwn(sRaw, "nc", "s"), "s.nc"),
      pq: jsonInt16(jsonOwn(sRaw, "pq", "s"), "s.pq"),
      gd: jsonNumber(jsonOwn(sRaw, "gd", "s"), "s.gd"),
      fl: jsonBoolean(jsonOwn(sRaw, "fl", "s"), "s.fl")
    };
    const mRaw = jsonRecord(jsonOwn(root, "m", "map"), "m");
    jsonKeys(
      mRaw,
      ["a", "n", "dbv", "dbid", "authid", "date", "rxid", "rxn", "rxa", "rxdb", "cr", "pub", "mo"],
      ["vu", "vd"],
      "m"
    );
    if (featureGates === "database-version" && version < 10 && (Object.prototype.hasOwnProperty.call(mRaw, "vu") || Object.prototype.hasOwnProperty.call(mRaw, "vd"))) {
      jsonFail("m", "vu/vd require native database version 10 or newer", "UNSUPPORTED_FEATURE");
    }
    const m = {
      a: jsonString(jsonOwn(mRaw, "a", "m"), "m.a"),
      n: jsonString(jsonOwn(mRaw, "n", "m"), "m.n"),
      dbv: jsonInt32(jsonOwn(mRaw, "dbv", "m"), "m.dbv"),
      dbid: jsonInt32(jsonOwn(mRaw, "dbid", "m"), "m.dbid"),
      authid: jsonInt32(jsonOwn(mRaw, "authid", "m"), "m.authid"),
      date: jsonString(jsonOwn(mRaw, "date", "m"), "m.date"),
      rxid: jsonUint32(jsonOwn(mRaw, "rxid", "m"), "m.rxid"),
      rxn: jsonString(jsonOwn(mRaw, "rxn", "m"), "m.rxn"),
      rxa: jsonString(jsonOwn(mRaw, "rxa", "m"), "m.rxa"),
      rxdb: jsonInt16(jsonOwn(mRaw, "rxdb", "m"), "m.rxdb"),
      cr: jsonStringArray(jsonOwn(mRaw, "cr", "m"), "m.cr"),
      pub: jsonBoolean(jsonOwn(mRaw, "pub", "m"), "m.pub"),
      mo: jsonString(jsonOwn(mRaw, "mo", "m"), "m.mo")
    };
    if (featureGates === "native-json" || version >= 10) {
      if (Object.prototype.hasOwnProperty.call(mRaw, "vu")) m.vu = jsonUint32(jsonOwn(mRaw, "vu", "m"), "m.vu");
      if (Object.prototype.hasOwnProperty.call(mRaw, "vd")) m.vd = jsonUint32(jsonOwn(mRaw, "vd", "m"), "m.vd");
    }
    const physicsRaw = jsonRecord(jsonOwn(root, "physics", "map"), "physics");
    jsonKeys(physicsRaw, ["shapes", "fixtures", "bodies", "bro", "joints", "ppm"], [], "physics");
    const physics = {
      shapes: jsonSlots(jsonOwn(physicsRaw, "shapes", "physics"), "physics.shapes", jsonShape),
      fixtures: jsonSlots(
        jsonOwn(physicsRaw, "fixtures", "physics"),
        "physics.fixtures",
        (entry, index) => jsonFixture(entry, index, featureGates, version)
      ),
      bodies: jsonSlots(
        jsonOwn(physicsRaw, "bodies", "physics"),
        "physics.bodies",
        (entry, index) => jsonBody(entry, index, featureGates, version)
      ),
      bro: jsonInt16Array(jsonOwn(physicsRaw, "bro", "physics"), "physics.bro"),
      joints: jsonSlots(jsonOwn(physicsRaw, "joints", "physics"), "physics.joints", jsonJoint),
      ppm: jsonInt16(jsonOwn(physicsRaw, "ppm", "physics"), "physics.ppm")
    };
    const spawnsValue = jsonOwn(root, "spawns", "map");
    if (!Array.isArray(spawnsValue)) jsonFail("spawns", "must be an array");
    const spawns = [];
    for (let i = 0; i < spawnsValue.length; i++) spawns.push(jsonSpawn(jsonOwn(spawnsValue, String(i), "spawns"), i));
    const capZonesValue = jsonOwn(root, "capZones", "map");
    if (!Array.isArray(capZonesValue)) jsonFail("capZones", "must be an array");
    const capZones = [];
    for (let i = 0; i < capZonesValue.length; i++)
      capZones.push(jsonCapZone(jsonOwn(capZonesValue, String(i), "capZones"), i));
    return { v: version, s, physics, spawns, capZones, m };
  }

  // src/core/native-mode-session.ts
  var MODES = ["b", "ar", "ard", "v", "sp", "bs"];
  var CANONICAL_DECIMAL_ID5 = /^(?:0|[1-9][0-9]*)$/;
  var INITIAL_ENERGY = {
    b: 1e3,
    ar: 750,
    ard: 500,
    v: 1e3,
    sp: 1e3,
    bs: 1e3
  };
  function invalid8(reason) {
    throw new Error(`Invalid native mode session input: ${reason}`);
  }
  function ownData4(value, key, label) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === void 0 || !("value" in descriptor))
      invalid8(`${label}.${String(key)} must be an own data property`);
    return descriptor.value;
  }
  function cloneProjectiles(projectiles) {
    return projectiles.map((projectile) => projectile === void 0 ? void 0 : Object.freeze({ ...projectile }));
  }
  function createNativeModeSession(options) {
    if (options === null || typeof options !== "object" || Array.isArray(options))
      invalid8("options must be a plain object");
    const prototype = Object.getPrototypeOf(options);
    if (prototype !== Object.prototype && prototype !== null) invalid8("options must be a plain object");
    const mode = Object.prototype.hasOwnProperty.call(options, "mode") ? ownData4(options, "mode", "options") : "b";
    if (typeof mode !== "string" || !MODES.includes(mode))
      invalid8("options.mode must be b, ar, ard, v, sp or bs");
    const nativeMode = mode;
    if ("physics" in options.arena && nativeMode !== "sp" && nativeMode !== "bs" && nativeMode !== "ar" && nativeMode !== "ard") {
      invalid8(
        `options.arena is a dynamic unified-world arena, which only supports modes sp, bs, ar and ard (mode ${JSON.stringify(nativeMode)} mechanics are not implemented in the dynamic world)`
      );
    }
    const hasExplicitPhysicsFactory = Object.prototype.hasOwnProperty.call(options, "physicsFactory");
    const suppliedFactory = hasExplicitPhysicsFactory ? ownData4(options, "physicsFactory", "options") : createClassicPhysics;
    if (typeof suppliedFactory !== "function") invalid8("options.physicsFactory must be a function");
    if (!hasExplicitPhysicsFactory && (nativeMode === "b" || nativeMode === "sp" || nativeMode === "bs" || nativeMode === "ar" || nativeMode === "ard")) {
      const unifiedOptions = Object.create(prototype);
      for (const key of Reflect.ownKeys(options)) {
        if (key === "mode") continue;
        Object.defineProperty(unifiedOptions, key, Object.getOwnPropertyDescriptor(options, key));
      }
      Object.defineProperty(unifiedOptions, "mode", {
        enumerable: true,
        configurable: true,
        writable: true,
        value: nativeMode
      });
      const unified = createNativeSession(unifiedOptions);
      const emptyProjectiles = Object.freeze([]);
      const withProjectiles = (base) => Object.freeze({ ...base, projectiles: base.projectiles ?? emptyProjectiles });
      const handle2 = Object.freeze({
        getState: () => withProjectiles(unified.getState()),
        getEvents: unified.getEvents,
        step: (inputs) => withProjectiles(unified.step(inputs)),
        stepWithEvents: (inputs) => {
          const res = unified.stepWithEvents(inputs);
          return Object.freeze({ ...res, state: withProjectiles(res.state) });
        },
        dispose: unified.dispose
      });
      registerSessionCheckpointHandlers(handle2, {
        save: () => saveNativeSessionCheckpoint(unified),
        restore: (cp) => {
          restoreNativeSessionCheckpoint(unified, cp);
        }
      });
      return handle2;
    }
    let currentInputs = {};
    let projectiles = [];
    let pendingProjectiles = [];
    let physicsAdvanced = false;
    let freshRound = true;
    const baseOptions = Object.create(prototype);
    for (const key of Reflect.ownKeys(options)) {
      if (key === "mode" || key === "physicsFactory") continue;
      Object.defineProperty(baseOptions, key, Object.getOwnPropertyDescriptor(options, key));
    }
    if ("physics" in options.arena && (nativeMode === "sp" || nativeMode === "bs" || nativeMode === "ar" || nativeMode === "ard")) {
      Object.defineProperty(baseOptions, "mode", {
        enumerable: true,
        configurable: true,
        writable: true,
        value: nativeMode
      });
    }
    Object.defineProperty(baseOptions, "physicsFactory", {
      enumerable: true,
      configurable: true,
      writable: true,
      value: () => {
        const backend = suppliedFactory();
        if (backend === null || typeof backend !== "object" || typeof backend.stepWorld !== "function" || typeof backend.dispose !== "function") {
          if (backend !== null && typeof backend === "object") backend.dispose?.();
          invalid8("options.physicsFactory must return a ClassicPhysics implementation");
        }
        const stepWorld = (discs, platforms, _maskedInputs, physicsOptions, _frame) => {
          const initializedDiscs = freshRound && nativeMode !== "b" && nativeMode !== "v" && nativeMode !== "sp" && nativeMode !== "bs" ? discs.map((disc) => ({ ...disc, energy: INITIAL_ENERGY[nativeMode] })) : discs;
          const world = backend.stepWorld(
            initializedDiscs,
            platforms,
            currentInputs,
            { ...physicsOptions, mode: nativeMode },
            { projectiles }
          );
          if (world.projectiles !== void 0 && !Array.isArray(world.projectiles))
            invalid8("physicsFactory returned a non-array projectile table");
          if (nativeMode !== "ar" && nativeMode !== "ard" && (world.projectiles?.length ?? 0) > 0)
            invalid8("projectiles require Arrow or Death Arrow mode");
          pendingProjectiles = cloneProjectiles(world.projectiles ?? []);
          physicsAdvanced = true;
          return world;
        };
        return {
          stepWorld,
          step(discs, platforms, inputs, physicsOptions, frame) {
            return stepWorld(discs, platforms, inputs, physicsOptions, frame).discs;
          },
          stepDetailed: stepWorld,
          dispose() {
            backend.dispose();
          }
        };
      }
    });
    const session = createNativeSession(baseOptions);
    function snapshot(base = session.getState()) {
      if ("physics" in options.arena) {
        return Object.freeze({
          ...base,
          projectiles: base.projectiles ?? Object.freeze([])
        });
      }
      const discs = freshRound && nativeMode !== "b" && nativeMode !== "v" && nativeMode !== "sp" && nativeMode !== "bs" ? base.discs.map(
        (disc) => disc === void 0 ? void 0 : Object.freeze({ ...disc, energy: INITIAL_ENERGY[nativeMode] })
      ) : base.discs;
      return Object.freeze({
        ...base,
        discs: Object.freeze(discs),
        projectiles: Object.freeze(cloneProjectiles(projectiles))
      });
    }
    function normalizeInputs(inputs, base) {
      const raw = inputs ?? {};
      if (raw === null || typeof raw !== "object" || Array.isArray(raw)) invalid8("inputs must be a plain object");
      const prototype2 = Object.getPrototypeOf(raw);
      if (prototype2 !== Object.prototype && prototype2 !== null) invalid8("inputs must be a plain object");
      if (Object.getOwnPropertySymbols(raw).length > 0) invalid8("inputs must not have symbol fields");
      const masked = {};
      const validated = {};
      for (const key of Object.getOwnPropertyNames(raw)) {
        if (!CANONICAL_DECIMAL_ID5.test(key))
          invalid8(`inputs key ${JSON.stringify(key)} is not a canonical decimal player ID`);
        const id = Number(key);
        if (!base.players[id]) invalid8(`inputs contains unknown player ${key}`);
        const value = ownData4(raw, key, "inputs");
        if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 63)
          invalid8(`inputs[${key}] must be an integer in [0, 63]`);
        validated[id] = value;
        masked[id] = value & 31;
      }
      const live = {};
      for (const disc of base.discs) {
        if (disc?.alive) live[disc.id] = validated[disc.id] ?? 0;
      }
      return { masked, full: live };
    }
    function stepWithEvents(inputs = {}) {
      const entry = session.getState();
      const ignoresInputs = entry.matchComplete || entry.fte === 0;
      const normalized = ignoresInputs ? null : normalizeInputs(inputs, entry);
      currentInputs = normalized?.full ?? {};
      physicsAdvanced = false;
      pendingProjectiles = [];
      const dynamicSecondary = "physics" in options.arena && (nativeMode === "sp" || nativeMode === "ar" || nativeMode === "ard");
      const result = session.stepWithEvents(
        ignoresInputs ? inputs : dynamicSecondary ? normalized.full : normalized.masked
      );
      if (result.events.newRound) {
        projectiles = [];
        freshRound = true;
      } else if (physicsAdvanced) {
        projectiles = pendingProjectiles;
        freshRound = false;
      }
      pendingProjectiles = [];
      return Object.freeze({ state: snapshot(result.state), events: result.events });
    }
    const handle = Object.freeze({
      getState: () => snapshot(),
      getEvents: () => session.getEvents(),
      step(inputs = {}) {
        return stepWithEvents(inputs).state;
      },
      stepWithEvents,
      dispose() {
        session.dispose();
      }
    });
    registerSessionCheckpointHandlers(handle, {
      save: () => ({
        base: saveNativeSessionCheckpoint(session),
        projectiles: projectiles.map((p) => p === void 0 ? void 0 : { ...p }),
        freshRound
      }),
      restore: (rawCp) => {
        const cp = rawCp;
        restoreNativeSessionCheckpoint(session, cp.base);
        projectiles = cp.projectiles.map((p) => p === void 0 ? void 0 : { ...p });
        freshRound = cp.freshRound;
        pendingProjectiles = [];
        currentInputs = {};
        physicsAdvanced = false;
      }
    });
    return handle;
  }

  // src/core/native-map-session.ts
  var NativeMapSessionError = class extends Error {
    constructor(code, path, reason) {
      super(`Unsupported native static Classic map at ${path}: ${reason}`);
      this.code = code;
      this.path = path;
      this.name = "NativeMapSessionError";
      Object.setPrototypeOf(this, new.target.prototype);
    }
  };
  function unsupported2(path, reason) {
    throw new NativeMapSessionError("UNSUPPORTED_STATIC_CLASSIC_MAP", path, reason);
  }
  function assertSupportedMechanics(map) {
  }
  function has2(value, key) {
    return Object.prototype.hasOwnProperty.call(value, key);
  }
  function material(value, kind, path) {
    if (!Number.isFinite(value)) unsupported2(path, "material must be finite");
    if (kind === "friction" && value > 1 || kind === "restitution" && value < 0) {
      unsupported2(path, `effective ${kind} ${value} is outside ClassicPhysics' supported range`);
    }
    return value;
  }
  function assertDefaultCollision(body, index) {
    const path = `physics.bodies[${index}].s`;
    if (body.s.f_c !== 1)
      unsupported2(`${path}.f_c`, `category ${body.s.f_c} cannot be represented by the Classic backend (requires 1)`);
    for (const key of ["f_p", "f_1", "f_2", "f_3", "f_4"]) {
      if (!body.s[key])
        unsupported2(`${path}.${key}`, "a non-default collision mask cannot be represented by the Classic backend");
    }
  }
  function assertStaticBody(body, index) {
    const path = `physics.bodies[${index}]`;
    if (body.cf.x !== 0 || body.cf.y !== 0 || body.cf.ct !== 0)
      unsupported2(`${path}.cf`, "active constant force requires the dynamic-world backend");
    if (body.fz.on) unsupported2(`${path}.fz.on`, "active force zones require the unified dynamic-world backend");
    if (body.s.type !== "s")
      unsupported2(`${path}.s.type`, `body type ${body.s.type} requires the unified dynamic-world backend`);
    if (body.fx.length === 0) unsupported2(`${path}.fx`, "empty static bodies have no Classic arena representation");
    if (body.lv[0] !== 0 || body.lv[1] !== 0 || body.av !== 0)
      unsupported2(path, "a static body with residual velocity is unsupported");
    if (body.s.ld !== 0 || body.s.ad !== 0) {
      unsupported2(`${path}.s`, "nonzero damping has no representation in the static Classic backend");
    }
    assertDefaultCollision(body, index);
  }
  function assertFixture(fixture, index) {
    const path = `physics.fixtures[${index}]`;
    if (fixture.np) unsupported2(`${path}.np`, "nonphysical fixtures require native renderer/no-physics semantics");
    if (fixture.ng) unsupported2(`${path}.ng`, "no-grapple fixtures are outside the bounded Classic backend");
    if (fixture.ig) unsupported2(`${path}.ig`, "inner-grapple fixtures are outside the bounded Classic backend");
  }
  function checkPolygon(shape, index) {
    const path = `physics.shapes[${index}].v`;
    if (shape.v.length < 3) unsupported2(path, "native degenerate-polygon circle fallback is not a polygon platform");
    if (shape.v.length > 100) unsupported2(path, "more than 100 vertices exceeds the ClassicPhysics input contract");
    const orientation = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let i = 0; i < shape.v.length; i++) {
      const a = shape.v[i];
      const b = shape.v[(i + 1) % shape.v.length];
      const c = shape.v[(i + 2) % shape.v.length];
      if (a[0] === b[0] && a[1] === b[1])
        unsupported2(path, "a closing or non-adjacent duplicate edge is unsupported by ClassicPhysics");
      if (orientation(a, b, c) === 0)
        unsupported2(path, "collinear consecutive vertices are not valid native Box2D polygon edges");
      for (let j = i + 1; j < shape.v.length; j++) {
        if (j === i || j === (i + 1) % shape.v.length || i === (j + 1) % shape.v.length) continue;
        const p = shape.v[j];
        const q = shape.v[(j + 1) % shape.v.length];
        const abP = orientation(a, b, p);
        const abQ = orientation(a, b, q);
        const pqA = orientation(p, q, a);
        const pqB = orientation(p, q, b);
        if ((abP > 0 && abQ < 0 || abP < 0 && abQ > 0) && (pqA > 0 && pqB < 0 || pqA < 0 && pqB > 0)) {
          unsupported2(path, `edges ${i} and ${j} intersect; vertex decomposition is not implemented`);
        }
      }
    }
  }
  function localPlatform(body, bodyId, fixture, fixtureId, shape, shapeId) {
    if (shape.sk) unsupported2(`physics.shapes[${shapeId}].sk`, "shrinking shapes require the dynamic native world");
    const localX = shape.type === "po" ? 0 : shape.c[0];
    const localY = shape.type === "po" ? 0 : shape.c[1];
    const cos = safeCos(body.a);
    const sin = safeSin(body.a);
    const common = {
      id: fixtureId,
      bodyId,
      x: body.p[0] + cos * localX - sin * localY,
      y: body.p[1] + sin * localX + cos * localY,
      color: fixture.f,
      friction: material(
        (fixture.fr ?? body.s.fric) * (fixture.fp ?? body.s.fricp ? -1 : 1),
        "friction",
        `physics.fixtures[${fixtureId}].fr/fp`
      ),
      restitution: material(fixture.re ?? body.s.re, "restitution", `physics.fixtures[${fixtureId}].re`),
      lethal: fixture.d,
      bodyX: body.p[0],
      bodyY: body.p[1],
      bodyAngle: body.a,
      localX,
      localY
    };
    if (shape.type === "bx") {
      return Object.freeze({
        ...common,
        shape: "box",
        width: shape.w,
        height: shape.h,
        angle: body.a + shape.a,
        localAngle: shape.a
      });
    }
    if (shape.type === "ci") {
      return Object.freeze({
        ...common,
        shape: "circle",
        radius: shape.r,
        // Circle angle is inert, but retaining it keeps the transform carrier
        // complete and mirrors createNewState/native-world normalization.
        angle: body.a + shape.a,
        localAngle: shape.a
      });
    }
    checkPolygon(shape, shapeId);
    return Object.freeze({
      ...common,
      shape: "polygon",
      vertices: Object.freeze(shape.v.map(([x, y]) => Object.freeze([x, y]))),
      angle: body.a,
      // Polygon scale, angle and centre were already baked by normalization;
      // applying shape.a or shape.c here would transform it twice.
      localAngle: 0
    });
  }
  function nativeMapToStaticArena(rawMap) {
    const map = validateNativeMapJson(rawMap);
    assertSupportedMechanics(map);
    if (map.s.pq !== 1 && map.s.pq !== 2) unsupported2("s.pq", `quality ${map.s.pq} is not 1 or 2`);
    if (map.capZones.length > 0)
      unsupported2("capZones", "capture zones and instant goals are outside this static session");
    for (let index = 0; index < map.physics.fixtures.length; index++) {
      const fixture = map.physics.fixtures[index];
      if (!fixture) continue;
      if (has2(fixture, "fs"))
        unsupported2(
          `physics.fixtures[${index}].fs`,
          "foot-sound presentation is not represented by a native session arena"
        );
      if (has2(fixture, "zp"))
        unsupported2(
          `physics.fixtures[${index}].zp`,
          "platform-zone metadata is not represented by a native session arena"
        );
    }
    const physics = normalizeNativeMap(map, { authored: true });
    if (physics.ss.length > 0) unsupported2("physics.ss", "active shrink carriers require the dynamic native world");
    for (let index = 0; index < physics.shapes.length; index++) {
      if (physics.shapes[index]?.sk)
        unsupported2(`physics.shapes[${index}].sk`, "shrinking shapes require the dynamic native world");
    }
    if (physics.joints.some((joint) => joint !== null && joint !== void 0)) {
      unsupported2("physics.joints", "all native joints are outside the static Classic backend");
    }
    const presentBodies = physics.bodies.filter((body) => body !== null && body !== void 0).length;
    if (physics.bro.length !== presentBodies || new Set(physics.bro).size !== physics.bro.length) {
      unsupported2("physics.bro", "body ordering must contain each present static body exactly once");
    }
    for (let index = 0; index < physics.bodies.length; index++) {
      const body = physics.bodies[index];
      if (body) assertStaticBody(body, index);
    }
    for (let index = 0; index < physics.fixtures.length; index++) {
      const fixture = physics.fixtures[index];
      if (fixture) assertFixture(fixture, index);
    }
    const fixtureOwners = /* @__PURE__ */ new Map();
    const platforms = [];
    for (let bodyId = 0; bodyId < physics.bodies.length; bodyId++) {
      const body = physics.bodies[bodyId];
      if (!body) continue;
      for (const fixtureId of body.fx) {
        const previousOwner = fixtureOwners.get(fixtureId);
        if (previousOwner !== void 0) {
          unsupported2(
            `physics.bodies[${bodyId}].fx`,
            `fixture ${fixtureId} is already owned by body ${previousOwner}; duplicate bodies would change contact ordering`
          );
        }
        fixtureOwners.set(fixtureId, bodyId);
        const fixture = physics.fixtures[fixtureId];
        const shape = physics.shapes[fixture.sh];
        platforms.push(localPlatform(body, bodyId, fixture, fixtureId, shape, fixture.sh));
      }
    }
    if (platforms.length === 0)
      unsupported2("physics.bodies", "map has no physical static fixtures; refusing to substitute an empty arena");
    if (map.spawns.length === 0)
      unsupported2("spawns", "map has no authored spawns; refusing to synthesize fallback positions");
    const spawns = map.spawns.map(
      (spawn) => Object.freeze({
        x: (spawn.x + 365) / physics.ppm,
        y: (spawn.y + 250) / physics.ppm,
        xv: spawn.xv / physics.ppm,
        yv: spawn.yv / physics.ppm,
        priority: spawn.priority,
        ffa: spawn.f,
        red: spawn.r,
        blue: spawn.b,
        green: spawn.gr,
        yellow: spawn.ye,
        ...spawn.n === void 0 ? {} : { n: spawn.n }
      })
    );
    return Object.freeze({
      ppm: physics.ppm,
      settings: Object.freeze({ respawn: map.s.re, noCollision: map.s.nc, fly: map.s.fl, quality: map.s.pq }),
      spawns: Object.freeze(spawns),
      platforms: Object.freeze(platforms),
      capZones: Object.freeze([])
    });
  }
  function sessionSpawns(map, physics) {
    return Object.freeze(
      map.spawns.map(
        (spawn) => Object.freeze({
          x: (spawn.x + 365) / physics.ppm,
          y: (spawn.y + 250) / physics.ppm,
          xv: spawn.xv / physics.ppm,
          yv: spawn.yv / physics.ppm,
          priority: spawn.priority,
          ffa: spawn.f,
          red: spawn.r,
          blue: spawn.b,
          green: spawn.gr,
          yellow: spawn.ye,
          ...spawn.n === void 0 ? {} : { n: spawn.n }
        })
      )
    );
  }
  function nativeMapToArena(rawMap, roomMode = "b") {
    const map = validateNativeMapJson(rawMap);
    assertSupportedMechanics(map);
    if (roomMode !== "b" && roomMode !== "sp" && roomMode !== "bs" && roomMode !== "ar" && roomMode !== "ard") {
      unsupported2(
        "roomMode",
        `room mode ${JSON.stringify(roomMode)} has no unified dynamic-world mechanics; VTOL requires a static arena`
      );
    }
    if (map.s.pq !== 1 && map.s.pq !== 2) unsupported2("s.pq", `quality ${map.s.pq} is not 1 or 2`);
    for (let index = 0; index < map.physics.fixtures.length; index++) {
      const fixture = map.physics.fixtures[index];
      if (!fixture) continue;
      if (has2(fixture, "fs"))
        unsupported2(
          `physics.fixtures[${index}].fs`,
          "foot-sound presentation is not represented by a native session arena"
        );
      if (has2(fixture, "zp"))
        unsupported2(
          `physics.fixtures[${index}].zp`,
          "platform-zone metadata is not represented by a native session arena"
        );
    }
    const physics = normalizeNativeMap(map, { authored: true });
    if (map.spawns.length === 0)
      unsupported2("spawns", "map has no authored spawns; refusing to synthesize fallback positions");
    const fixtureOwners = /* @__PURE__ */ new Set();
    let physicalFixtures = 0;
    for (const body of physics.bodies) {
      if (!body) continue;
      for (const id of body.fx) {
        if (fixtureOwners.has(id)) unsupported2("physics.bro", `fixture ${id} has more than one body owner`);
        fixtureOwners.add(id);
        if (!physics.fixtures[id].np) {
          physicalFixtures++;
          const shape = physics.shapes[physics.fixtures[id].sh];
          if (shape.type === "po") checkPolygon(shape, physics.fixtures[id].sh);
        }
      }
    }
    if (physicalFixtures === 0)
      unsupported2("physics.bodies", "map has no physical fixtures; refusing to substitute an empty arena");
    return Object.freeze({
      ppm: physics.ppm,
      settings: Object.freeze({ respawn: map.s.re, noCollision: map.s.nc, fly: map.s.fl, quality: map.s.pq }),
      spawns: sessionSpawns(map, physics),
      physics,
      capZones: Object.freeze(map.capZones.map((zone) => Object.freeze({ ...zone })))
    });
  }

  // src/tools/bonk-live-drift-local.ts
  var VALID_MODES = /* @__PURE__ */ new Set(["b", "ar", "ard", "v", "sp", "bs"]);
  var API_KEY = "__bonkLiveDriftLocal";
  function toTeam(team) {
    if (team === 0 || team === 1 || team === 2 || team === 3 || team === 4 || team === 5) return team;
    return 1;
  }
  function toCountdownTicks(ftu) {
    if (ftu === 5 || ftu === 60 || ftu === 90) return ftu;
    return 90;
  }
  var pooledDynamicWorld = null;
  var pooledClassicPhysics = null;
  function getPooledDynamicWorld() {
    if (!pooledDynamicWorld) {
      const inner = createNativeClassicWorld();
      pooledDynamicWorld = { step: inner.step, dispose: () => {
      } };
    }
    return pooledDynamicWorld;
  }
  function getPooledClassicPhysics() {
    if (!pooledClassicPhysics) {
      const inner = createClassicPhysics();
      pooledClassicPhysics = {
        step: inner.step,
        stepWorld: inner.stepWorld,
        stepDetailed: inner.stepDetailed,
        dispose: () => {
        }
      };
    }
    return pooledClassicPhysics;
  }
  function resolveMatchedSeed(arenaSpawns, players, initialSeed, teamsEnabled, discs) {
    const bonkCoords = discs.filter((d) => d !== null).map((d) => ({ id: d.id, x: d.x, y: d.y }));
    if (bonkCoords.length === 0) return initialSeed;
    const matchesSeed = (candSeed) => {
      const plan = dealNativeSpawns({ spawns: arenaSpawns, players, seed: candSeed, teamsEnabled });
      let err = 0;
      for (const bc of bonkCoords) {
        const a = plan.assignments.find((entry) => entry.playerId === bc.id);
        if (!a) return Infinity;
        err = Math.max(err, Math.abs(bc.x - a.x), Math.abs(bc.y - a.y));
      }
      return err;
    };
    let bestSeed = initialSeed;
    let bestErr = matchesSeed(initialSeed);
    if (bestErr <= 1e-6) return bestSeed;
    for (let cand = 0; cand <= 100; cand++) {
      const err = matchesSeed(cand);
      if (err < bestErr) {
        bestErr = err;
        bestSeed = cand;
        if (bestErr <= 1e-9) break;
      }
    }
    return bestSeed;
  }
  function createLocalSession(cfg, discs) {
    const players = (cfg.players.length > 0 ? cfg.players : [{ id: 0, team: 1 }]).map((p) => ({
      id: p.id,
      team: toTeam(p.team),
      ...p.name ? { name: p.name } : {}
    }));
    if (cfg.ga === "f" || cfg.mode === "f") {
      return {
        session: createNativeFootballSession({ players, seed: cfg.seed, roundsToWin: cfg.roundsToWin }),
        resolvedSeed: cfg.seed
      };
    }
    const mode = VALID_MODES.has(cfg.mode) ? cfg.mode : "b";
    const teamsEnabled = cfg.teamsEnabled || players.some((p) => p.team > 1);
    const countdownTicks = toCountdownTicks(cfg.ftu);
    if (mode === "v") {
      const staticArena = nativeMapToStaticArena(cfg.map);
      const resolvedSeed2 = resolveMatchedSeed(staticArena.spawns, players, cfg.seed, teamsEnabled, discs);
      return {
        session: createNativeModeSession({
          arena: staticArena,
          players,
          seed: resolvedSeed2,
          teamsEnabled,
          roundsToWin: cfg.roundsToWin,
          countdownTicks,
          mode,
          physicsFactory: getPooledClassicPhysics
        }),
        resolvedSeed: resolvedSeed2
      };
    }
    const arena = nativeMapToArena(cfg.map, mode);
    const resolvedSeed = resolveMatchedSeed(arena.spawns, players, cfg.seed, teamsEnabled, discs);
    const session = createNativeSession({
      arena,
      players,
      seed: resolvedSeed,
      teamsEnabled,
      roundsToWin: cfg.roundsToWin,
      countdownTicks,
      mode,
      dynamicWorldFactory: getPooledDynamicWorld
    });
    return { session, resolvedSeed };
  }
  function compareMapPhysics(localPhys, bonkPhysRaw) {
    if (!bonkPhysRaw || typeof bonkPhysRaw !== "object") {
      return { maxError: 0, summary: "Map: no state.physics", detail: null };
    }
    const bp = bonkPhysRaw;
    let maxError = 0;
    let detail = null;
    const checkNum = (label, bv, lv) => {
      if (typeof bv !== "number" || typeof lv !== "number" || !Number.isFinite(bv) || !Number.isFinite(lv)) return;
      const err = Math.abs(bv - lv);
      if (err > maxError) {
        maxError = err;
        detail = `${label}: B=${bv.toFixed(4)} L=${lv.toFixed(4)}`;
      }
    };
    const checkEq = (label, bv, lv) => {
      if (bv !== lv && maxError < 1) {
        maxError = 1;
        detail = `${label}: B=${String(bv)} L=${String(lv)}`;
      }
    };
    checkNum("map.ppm", bp.ppm, localPhys.ppm);
    const bBro = Array.isArray(bp.bro) ? bp.bro : [];
    checkEq("map.bro.length", bBro.length, localPhys.bro.length);
    for (let i = 0; i < Math.min(bBro.length, localPhys.bro.length); i++) {
      checkEq(`map.bro[${i}]`, bBro[i], localPhys.bro[i]);
    }
    const bShapes = Array.isArray(bp.shapes) ? bp.shapes : [];
    checkEq("map.shapes.length", bShapes.length, localPhys.shapes.length);
    for (let i = 0; i < Math.min(bShapes.length, localPhys.shapes.length); i++) {
      const bs = bShapes[i];
      const ls = localPhys.shapes[i];
      if (!bs || !ls) continue;
      checkEq(`shape[${i}].type`, bs.type, ls.type);
      const bc = Array.isArray(bs.c) ? bs.c : [];
      checkNum(`shape[${i}].c[0]`, bc[0], ls.c[0]);
      checkNum(`shape[${i}].c[1]`, bc[1], ls.c[1]);
      if (ls.type === "bx") {
        checkNum(`shape[${i}].a`, bs.a, ls.a);
        checkNum(`shape[${i}].w`, bs.w, ls.w);
        checkNum(`shape[${i}].h`, bs.h, ls.h);
      } else if (ls.type === "ci") {
        checkNum(`shape[${i}].r`, bs.r, ls.r);
      } else if (ls.type === "po") {
        const bv = Array.isArray(bs.v) ? bs.v : [];
        checkEq(`shape[${i}].v.length`, bv.length, ls.v.length);
        for (let k = 0; k < Math.min(bv.length, ls.v.length); k++) {
          checkNum(`shape[${i}].v[${k}][0]`, bv[k]?.[0], ls.v[k]?.[0]);
          checkNum(`shape[${i}].v[${k}][1]`, bv[k]?.[1], ls.v[k]?.[1]);
        }
      }
    }
    const bFixtures = Array.isArray(bp.fixtures) ? bp.fixtures : [];
    checkEq("map.fixtures.length", bFixtures.length, localPhys.fixtures.length);
    for (let i = 0; i < Math.min(bFixtures.length, localPhys.fixtures.length); i++) {
      const bf = bFixtures[i];
      const lf = localPhys.fixtures[i];
      if (!bf || !lf) continue;
      checkEq(`fixture[${i}].sh`, bf.sh, lf.sh);
      checkEq(`fixture[${i}].d`, bf.d, lf.d);
      checkEq(`fixture[${i}].np`, bf.np, lf.np);
      checkNum(`fixture[${i}].fr`, bf.fr, lf.fr);
      checkNum(`fixture[${i}].re`, bf.re, lf.re);
      checkNum(`fixture[${i}].de`, bf.de, lf.de);
    }
    const bBodies = Array.isArray(bp.bodies) ? bp.bodies : [];
    checkEq("map.bodies.length", bBodies.length, localPhys.bodies.length);
    for (let i = 0; i < Math.min(bBodies.length, localPhys.bodies.length); i++) {
      const bb = bBodies[i];
      const lb = localPhys.bodies[i];
      if (!bb || !lb) continue;
      const bpVec = Array.isArray(bb.p) ? bb.p : [];
      const blv = Array.isArray(bb.lv) ? bb.lv : [];
      checkNum(`body[${i}].p[0]`, bpVec[0], lb.p[0]);
      checkNum(`body[${i}].p[1]`, bpVec[1], lb.p[1]);
      checkNum(`body[${i}].a`, bb.a, lb.a);
      checkNum(`body[${i}].lv[0]`, blv[0], lb.lv[0]);
      checkNum(`body[${i}].lv[1]`, blv[1], lb.lv[1]);
      checkNum(`body[${i}].av`, bb.av, lb.av);
      const bs = bb.s && typeof bb.s === "object" ? bb.s : null;
      if (bs) {
        checkEq(`body[${i}].s.type`, bs.type, lb.s.type);
        checkNum(`body[${i}].s.fric`, bs.fric, lb.s.fric);
        checkNum(`body[${i}].s.re`, bs.re, lb.s.re);
        checkNum(`body[${i}].s.de`, bs.de, lb.s.de);
        checkEq(`body[${i}].s.f_c`, bs.f_c, lb.s.f_c);
      }
    }
    const bJoints = Array.isArray(bp.joints) ? bp.joints : [];
    checkEq("map.joints.length", bJoints.length, localPhys.joints.length);
    for (let i = 0; i < Math.min(bJoints.length, localPhys.joints.length); i++) {
      const bj = bJoints[i];
      const lj = localPhys.joints[i];
      if (!bj || !lj) continue;
      checkEq(`joint[${i}].type`, bj.type, lj.type);
      checkEq(`joint[${i}].ba`, bj.ba, lj.ba);
      checkEq(`joint[${i}].bb`, bj.bb, lj.bb);
    }
    return {
      maxError,
      summary: maxError <= 1e-9 ? `Map OK (${localPhys.bodies.length}b/${localPhys.shapes.length}s/${localPhys.joints.length}j)` : `Map ERR: ${detail}`,
      detail
    };
  }
  function compareTick(local, bonk) {
    let maxError = 0;
    let diagnosis = null;
    const check = (label, bv, lv) => {
      if (typeof bv !== "number" || typeof lv !== "number" || !Number.isFinite(bv) || !Number.isFinite(lv)) return;
      const err = Math.abs(bv - lv);
      if (err > maxError) {
        maxError = err;
        diagnosis = `${label}: B=${bv.toFixed(4)} L=${lv.toFixed(4)}`;
      }
    };
    for (let i = 0; i < bonk.discs.length; i++) {
      const bd = bonk.discs[i];
      const ld = bd ? local.discs[bd.id] : void 0;
      if (!bd || !ld) continue;
      check(`P${bd.id}.x`, bd.x, ld.x);
      check(`P${bd.id}.y`, bd.y, ld.y);
      check(`P${bd.id}.xv`, bd.xv, ld.xv);
      check(`P${bd.id}.yv`, bd.yv, ld.yv);
      check(`P${bd.id}.a`, bd.a, ld.angle);
      check(`P${bd.id}.av`, bd.av, ld.angularVelocity);
      if (typeof bd.a1a === "number") check(`P${bd.id}.a1a`, bd.a1a, ld.energy);
    }
    const localBodies = local.physics?.bodies ?? [];
    for (const bb of bonk.bodies) {
      const lb = localBodies[bb.id];
      if (!lb) continue;
      check(`B#${bb.id}.x`, bb.x, lb.p[0]);
      check(`B#${bb.id}.y`, bb.y, lb.p[1]);
      check(`B#${bb.id}.a`, bb.a, lb.a);
      check(`B#${bb.id}.xv`, bb.xv, lb.lv[0]);
      check(`B#${bb.id}.yv`, bb.yv, lb.lv[1]);
      check(`B#${bb.id}.av`, bb.av, lb.av);
    }
    const localProj = local.projectiles ?? [];
    for (let i = 0; i < bonk.projectiles.length; i++) {
      const bp = bonk.projectiles[i];
      const lp = localProj[i];
      if (!bp || !lp) continue;
      check(`Proj#${i}.x`, bp.x, lp.x);
      check(`Proj#${i}.y`, bp.y, lp.y);
    }
    const footballState = local.football;
    if (bonk.ball && footballState?.ball) {
      check("Ball.x", bonk.ball.x, footballState.ball.x);
      check("Ball.y", bonk.ball.y, footballState.ball.y);
    }
    const localZones = local.capZones ?? [];
    const bonkZones = bonk.capZones ?? [];
    for (let i = 0; i < Math.min(localZones.length, bonkZones.length); i++) {
      const bz = bonkZones[i];
      const lz = localZones[i];
      if (!bz || !lz) continue;
      check(`CapZone#${i}.p`, bz.p, lz.p);
      check(`CapZone#${i}.o`, bz.o, lz.o);
      check(`CapZone#${i}.ot`, bz.ot, lz.ot);
      check(`CapZone#${i}.f`, bz.f, lz.f);
    }
    return { maxError, diagnosis };
  }
  (function main() {
    const pageWin = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
    const pageDoc = pageWin.document || document;
    if (pageWin[API_KEY]) return;
    const S = {
      active: true,
      overlayEnabled: true,
      showStaticMap: false,
      roundActive: false,
      waitingForRoundStart: false,
      tick: 0,
      rc: null,
      lastFtu: null,
      lastStepFig: null,
      inRollbackReplay: false,
      pendingInputs: null,
      pendingFtu: null,
      pendingFromTick: 0,
      stateTickMap: typeof WeakMap === "function" ? /* @__PURE__ */ new WeakMap() : null,
      committedStates: [],
      lastGs: null,
      lastMapObj: null,
      dynamicBodyIds: [],
      session: null,
      resetCfg: null,
      checkpoints: /* @__PURE__ */ new Map(),
      inputHistory: [],
      roundSeq: 0,
      localState: null,
      bonkFrame: null,
      ppm: 12,
      lastStepMaxError: 0,
      worstMaxError: 0,
      lastDiagnosis: "",
      mapStatus: "Map: -",
      lastErrorMsg: "",
      recordedTrace: null,
      hookInstalled: false
    };
    function hasInputShape(entry) {
      return Boolean(entry) && typeof entry === "object" && ("left" in entry || "right" in entry || "up" in entry || "down" in entry || "action" in entry || "action2" in entry || "heavy" in entry || "special" in entry);
    }
    function findInputMap(state, arg1, arg2) {
      for (const cand of [arg1, state.inputState, arg2]) {
        if (!cand || typeof cand !== "object") continue;
        for (const val of Object.values(cand)) {
          if (hasInputShape(val)) return cand;
        }
      }
      return null;
    }
    function packPlayerInput(inp, disc) {
      let mask = 0;
      if (inp && typeof inp === "object") {
        if (inp.left) mask |= 1;
        if (inp.right) mask |= 2;
        if (inp.up) mask |= 4;
        if (inp.down) mask |= 8;
        if (inp.action || inp.heavy) mask |= 16;
        if (inp.action2 || inp.grapple || inp.special) mask |= 32;
      } else if (disc) {
        if (disc.a1 === true) mask |= 16;
        if (disc.a2 === true) mask |= 32;
      }
      return mask;
    }
    function extractInputs(state, arg1, arg2) {
      const out = {};
      const src = findInputMap(state, arg1, arg2);
      const discs = state.discs || [];
      for (let i = 0; i < discs.length; i++) {
        const d = discs[i];
        if (!d) continue;
        const entry = src && src[i] || d.inputState || null;
        out[i] = packPlayerInput(entry, d);
      }
      return out;
    }
    function extractDiscs(state) {
      const discs = state.discs || [];
      return discs.map((raw, i) => {
        const d = raw;
        if (!d) return null;
        const sw = d.swing;
        return {
          id: i,
          x: d.x ?? 0,
          y: d.y ?? 0,
          xv: d.xv ?? 0,
          yv: d.yv ?? 0,
          a: d.a ?? 0,
          av: d.av ?? 0,
          a1: d.a1 === true,
          a2: d.a2 === true,
          a1a: typeof d.a1a === "number" ? d.a1a : void 0,
          team: d.team,
          ds: d.ds,
          sx: typeof d.sx === "number" ? d.sx : void 0,
          sy: typeof d.sy === "number" ? d.sy : void 0,
          sxv: typeof d.sxv === "number" ? d.sxv : void 0,
          syv: typeof d.syv === "number" ? d.syv : void 0,
          swing: sw && typeof sw.b === "number" && Array.isArray(sw.p) ? { b: sw.b, p: [sw.p[0] ?? 0, sw.p[1] ?? 0], l: sw.l ?? 0 } : null,
          alive: true
        };
      });
    }
    function extractPlayers(state) {
      const out = [];
      const players = state.players || [];
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (p) {
          out.push({
            id: i,
            team: typeof p.team === "number" ? p.team : 1,
            name: p.userName || p.name || void 0
          });
        }
      }
      if (out.length === 0 && Array.isArray(state.discs)) {
        for (let i = 0; i < state.discs.length; i++) {
          const d = state.discs[i];
          if (d) out.push({ id: i, team: typeof d.team === "number" ? d.team : 1 });
        }
      }
      return out;
    }
    function collectDynamicBodyIds(map, state) {
      const ids = /* @__PURE__ */ new Set();
      const mapBodies = map?.physics?.bodies ?? [];
      for (let i = 0; i < mapBodies.length; i++) {
        const b = mapBodies[i];
        if (b?.s && (b.s.type === "d" || b.s.type === "k")) ids.add(i);
      }
      const stateBodies = state.physics?.bodies ?? [];
      for (let i = 0; i < stateBodies.length; i++) {
        const b = stateBodies[i];
        if (b && (b.type === "d" || b.type === "k" || b.s?.type === "d" || b.s?.type === "k")) ids.add(i);
      }
      return Array.from(ids).sort((a, b) => a - b);
    }
    function extractBodies(state, bodyIds) {
      const out = [];
      const bodies = state.physics?.bodies;
      if (!Array.isArray(bodies) || bodyIds.length === 0) return out;
      for (const id of bodyIds) {
        const b = bodies[id];
        if (!b || !Array.isArray(b.p)) continue;
        out.push({
          id,
          x: b.p[0] ?? 0,
          y: b.p[1] ?? 0,
          a: b.a ?? 0,
          xv: Array.isArray(b.lv) ? b.lv[0] ?? 0 : 0,
          yv: Array.isArray(b.lv) ? b.lv[1] ?? 0 : 0,
          av: b.av ?? 0
        });
      }
      return out;
    }
    function extractCapZones(state) {
      const raw = Array.isArray(state.capZones) ? state.capZones : [];
      const out = [];
      for (let i = 0; i < raw.length; i++) {
        const z = raw[i];
        if (!z) continue;
        out.push({
          ty: typeof z.ty === "number" ? z.ty : 1,
          p: typeof z.p === "number" ? z.p : 0,
          l: typeof z.l === "number" ? z.l : 0,
          i: typeof z.i === "number" ? z.i : 0,
          o: typeof z.o === "number" ? z.o : -1,
          ot: typeof z.ot === "number" ? z.ot : -1,
          f: typeof z.f === "number" ? z.f : -1
        });
      }
      return out;
    }
    function extractBall(state) {
      const b = state.ball;
      if (b && typeof b.x === "number") {
        return { x: b.x, y: b.y ?? 0, xv: b.xv ?? 0, yv: b.yv ?? 0 };
      }
      return null;
    }
    function extractProjectiles(state) {
      const raw = Array.isArray(state.projectiles) ? state.projectiles : [];
      return raw.map((entry, i) => {
        const p = entry;
        if (!p || typeof p.x !== "number") return null;
        return {
          id: i,
          did: typeof p.did === "number" ? p.did : -1,
          x: p.x,
          y: p.y ?? 0,
          xv: p.xv ?? 0,
          yv: p.yv ?? 0,
          a: p.a ?? 0,
          av: p.av ?? 0,
          fte: typeof p.fte === "number" ? p.fte : 0,
          type: p.type || "arrow",
          team: typeof p.team === "number" ? p.team : 1
        };
      });
    }
    function stateFingerprint(state, bodyIds) {
      const ftu = typeof state.ftu === "number" ? state.ftu : -1;
      const fte = typeof state.fte === "number" ? state.fte : -1;
      const rc = typeof state.rc === "number" ? state.rc : 0;
      const parts = [String(ftu), String(fte), String(rc)];
      const discs = Array.isArray(state.discs) ? state.discs : [];
      for (let i = 0; i < discs.length; i++) {
        const d = discs[i];
        if (!d) continue;
        parts.push(
          `${i}:${d.x ?? 0},${d.y ?? 0},${d.xv ?? 0},${d.yv ?? 0},${d.a ?? 0},${d.av ?? 0},${d.a1 ? 1 : 0},${d.a2 ? 1 : 0},${d.a1a ?? 0},${d.ds ?? 0},${d.da ?? 0}`
        );
      }
      const bodies = state.physics?.bodies;
      if (Array.isArray(bodies)) {
        for (let k = 0; k < Math.min(bodyIds.length, 4); k++) {
          const id = bodyIds[k];
          const b = bodies[id];
          if (!b || !Array.isArray(b.p)) continue;
          parts.push(`b${id}:${b.p[0] ?? 0},${b.p[1] ?? 0},${b.lv?.[0] ?? 0},${b.lv?.[1] ?? 0}`);
        }
      }
      const proj = Array.isArray(state.projectiles) ? state.projectiles : [];
      parts.push(`p${proj.length}`);
      return parts.join("|");
    }
    function findRollbackTick(state, curFig, curFtu, curFp) {
      if (S.stateTickMap?.has(state)) return S.stateTickMap.get(state) ?? null;
      if (S.committedStates.length === 0 || S.pendingInputs === null) return null;
      const ftuRegressed = typeof S.pendingFtu === "number" && S.pendingFtu >= 0 && curFtu > S.pendingFtu;
      const figRegressed = curFig !== null && S.lastStepFig !== null && curFig < S.lastStepFig;
      if (!ftuRegressed && !figRegressed) return null;
      const maxAllowedTick = S.inRollbackReplay ? S.pendingFromTick - 1 : S.pendingFromTick;
      if (maxAllowedTick < 0) return null;
      const minIdx = Math.max(0, S.committedStates.length - 300);
      for (let i = S.committedStates.length - 1; i >= minIdx; i--) {
        const entry = S.committedStates[i];
        if (entry.tick <= maxAllowedTick && entry.ftu === curFtu && entry.fp === curFp) return entry.tick;
      }
      if (ftuRegressed) {
        for (let i = S.committedStates.length - 1; i >= minIdx; i--) {
          const entry = S.committedStates[i];
          if (entry.tick <= maxAllowedTick && entry.ftu === curFtu) return entry.tick;
        }
      }
      return null;
    }
    function startNewRound(state, gs) {
      const map = gs.map || null;
      const ga = gs.ga || "b";
      const mode = ga === "f" ? "f" : gs.mo || "b";
      if (!map && ga !== "f") {
        S.roundActive = false;
        S.lastErrorMsg = "Waiting for map data";
        return;
      }
      if (S.session) {
        S.session.dispose();
        S.session = null;
      }
      S.lastMapObj = map;
      S.dynamicBodyIds = collectDynamicBodyIds(map, state);
      const players = extractPlayers(state);
      const discs = extractDiscs(state);
      const bodies = extractBodies(state, S.dynamicBodyIds);
      const projectiles = extractProjectiles(state);
      const ball = extractBall(state);
      const roundSeed = typeof state.seed === "number" ? state.seed : typeof gs.seed === "number" ? gs.seed : 0;
      const roundFtu = typeof state.ftu === "number" ? state.ftu : 90;
      const teamsEnabled = Boolean(gs.tea) || players.some((p) => p.team > 1);
      let cfg = {
        map,
        mode,
        ga,
        teamsEnabled,
        roundsToWin: typeof gs.wl === "number" ? gs.wl : 3,
        seed: roundSeed,
        ftu: roundFtu,
        players
      };
      try {
        const { session, resolvedSeed } = createLocalSession(cfg, discs);
        cfg = { ...cfg, seed: resolvedSeed };
        const initial = session.getState();
        const capZones = extractCapZones(state);
        const cmp = compareTick(initial, { discs, bodies, projectiles, ball, capZones });
        let mapErr = 0;
        if (initial.physics && state.physics) {
          const mapCmp = compareMapPhysics(initial.physics, state.physics);
          mapErr = mapCmp.maxError;
          S.mapStatus = mapCmp.summary;
          if (mapCmp.detail && cmp.maxError < mapCmp.maxError) {
            cmp.maxError = mapCmp.maxError;
            cmp.diagnosis = mapCmp.detail;
          }
        } else {
          S.mapStatus = ga === "f" ? "Map: Football pitch" : "Map: Static arena";
        }
        S.roundSeq++;
        S.session = session;
        S.resetCfg = cfg;
        S.checkpoints = /* @__PURE__ */ new Map();
        const cp0 = saveNativeSessionCheckpoint(session);
        if (cp0) S.checkpoints.set(0, cp0);
        S.inputHistory = [];
        S.localState = initial;
        S.bonkFrame = { discs, bodies, projectiles, ball };
        S.ppm = ga === "f" ? 11 : initial.physics?.ppm ?? 12;
        S.roundActive = true;
        S.waitingForRoundStart = false;
        S.tick = 0;
        S.lastStepMaxError = Math.max(cmp.maxError, mapErr);
        S.worstMaxError = Math.max(cmp.maxError, mapErr);
        S.lastDiagnosis = cmp.diagnosis || "";
        S.lastErrorMsg = "";
        S.pendingInputs = null;
        S.pendingFromTick = 0;
        S.inRollbackReplay = false;
        S.stateTickMap = typeof WeakMap === "function" ? /* @__PURE__ */ new WeakMap() : null;
        S.stateTickMap?.set(state, 0);
        S.committedStates = [{ tick: 0, ftu: roundFtu, fp: stateFingerprint(state, S.dynamicBodyIds) }];
        S.recordedTrace = {
          schema: "bonk.rl.env.native-trace",
          version: 1,
          tps: 30,
          mode,
          ga,
          teamsEnabled,
          seed: cfg.seed,
          ftu: roundFtu,
          map,
          players,
          spawns: discs.filter(Boolean).map((d) => ({ id: d.id, x: d.sx ?? d.x, y: d.sy ?? d.y })),
          ticks: []
        };
      } catch (err) {
        S.roundActive = false;
        S.lastErrorMsg = err instanceof Error ? err.message : String(err);
      }
    }
    function onStepHook(state, rawInputs, arg2OrGs, maybeGs) {
      try {
        if (!state || !Array.isArray(state.discs)) return;
        const arg2 = arguments.length >= 4 ? arg2OrGs : null;
        const gs = arguments.length >= 4 ? maybeGs : arg2OrGs;
        if (gs) S.lastGs = gs;
        const rc = typeof state.rc === "number" ? state.rc : null;
        const ftu = typeof state.ftu === "number" ? state.ftu : -1;
        const curFig = typeof pageWin.__bonkFig === "number" ? pageWin.__bonkFig : null;
        const activeGs = gs || S.lastGs || {};
        const ga = activeGs.ga || "b";
        const mapChanged = Boolean(activeGs.map && S.lastMapObj && activeGs.map !== S.lastMapObj);
        if (S.waitingForRoundStart) {
          const freshStart = mapChanged || S.rc !== null && rc !== null && rc !== S.rc || ftu >= 0;
          if (!freshStart) {
            S.rc = rc;
            S.lastFtu = ftu;
            S.lastStepFig = curFig;
            return;
          }
          S.waitingForRoundStart = false;
        }
        if (curFig !== null && S.lastStepFig !== null && curFig > S.lastStepFig) {
          S.inRollbackReplay = false;
        }
        let curFp = null;
        let rollbackTick = null;
        if (S.roundActive && !mapChanged && (S.rc === null || rc === null || rc === S.rc)) {
          curFp = stateFingerprint(state, S.dynamicBodyIds);
          rollbackTick = findRollbackTick(state, curFig, ftu, curFp);
        }
        if (rollbackTick !== null && S.session && S.resetCfg) {
          S.inRollbackReplay = true;
          S.tick = rollbackTick;
          while (S.committedStates.length > 0 && S.committedStates[S.committedStates.length - 1].tick > rollbackTick) {
            S.committedStates.pop();
          }
          const traceTicks = S.recordedTrace?.ticks;
          if (traceTicks) {
            while (traceTicks.length > 0 && traceTicks[traceTicks.length - 1].t > rollbackTick) {
              traceTicks.pop();
            }
          }
          for (const k of Array.from(S.checkpoints.keys())) {
            if (k > rollbackTick) S.checkpoints.delete(k);
          }
          S.inputHistory.length = Math.min(rollbackTick, S.inputHistory.length);
          const exactCp = S.checkpoints.get(rollbackTick);
          let st;
          if (exactCp && restoreNativeSessionCheckpoint(S.session, exactCp)) {
            st = S.session.getState();
          } else {
            let baseTick = 0;
            let baseCp = null;
            for (const [cpTick, cpVal] of S.checkpoints) {
              if (cpTick <= rollbackTick && cpTick >= baseTick) {
                baseTick = cpTick;
                baseCp = cpVal;
              }
            }
            if (baseCp && restoreNativeSessionCheckpoint(S.session, baseCp)) {
              st = S.session.getState();
            } else {
              S.session.dispose();
              const rebuilt = createLocalSession(S.resetCfg, []);
              S.session = rebuilt.session;
              baseTick = 0;
              st = S.session.getState();
            }
            for (let i = baseTick; i < S.inputHistory.length; i++) {
              st = S.session.step(S.inputHistory[i]);
              if ((i + 1) % 32 === 0 || i + 1 >= S.inputHistory.length - 32) {
                const cp = saveNativeSessionCheckpoint(S.session);
                if (cp) S.checkpoints.set(i + 1, cp);
              }
            }
          }
          S.localState = st;
          S.pendingInputs = extractInputs(state, rawInputs, arg2);
          S.pendingFtu = ftu;
          S.pendingFromTick = rollbackTick;
          S.rc = rc;
          S.lastFtu = ftu;
          S.lastStepFig = curFig;
          return;
        }
        const roundRestarted = !S.roundActive || mapChanged || S.rc !== null && rc !== null && rc !== S.rc || S.lastFtu !== null && S.lastFtu === -1 && ftu > 0;
        if (roundRestarted && ftu < 0 && ga !== "f") {
          S.roundActive = false;
          S.waitingForRoundStart = true;
          S.lastMapObj = activeGs.map || null;
          S.rc = rc;
          S.lastFtu = ftu;
          S.pendingInputs = null;
          S.lastStepFig = curFig;
          return;
        }
        S.rc = rc;
        S.lastFtu = ftu;
        if (roundRestarted) {
          startNewRound(state, activeGs);
        } else if (S.pendingInputs !== null && S.session) {
          const discs = extractDiscs(state);
          const bodies = extractBodies(state, S.dynamicBodyIds);
          const projectiles = extractProjectiles(state);
          const ball = extractBall(state);
          const capZones = extractCapZones(state);
          const fp = curFp !== null ? curFp : stateFingerprint(state, S.dynamicBodyIds);
          S.tick++;
          const tickInputs = S.pendingInputs;
          S.inputHistory.push(tickInputs);
          const localState = S.session.step(tickInputs);
          const cp = saveNativeSessionCheckpoint(S.session);
          if (cp) {
            S.checkpoints.set(S.tick, cp);
            const staleTick = S.tick - 64;
            if (staleTick > 0 && staleTick % 32 !== 0) S.checkpoints.delete(staleTick);
          }
          S.localState = localState;
          S.bonkFrame = { discs, bodies, projectiles, ball };
          const cmp = compareTick(localState, { discs, bodies, projectiles, ball, capZones });
          S.lastStepMaxError = cmp.maxError;
          if (cmp.maxError > S.worstMaxError) S.worstMaxError = cmp.maxError;
          if (cmp.diagnosis) S.lastDiagnosis = `@t=${S.tick} ${cmp.diagnosis}`;
          S.stateTickMap?.set(state, S.tick);
          S.committedStates.push({ tick: S.tick, ftu, fp });
          if (S.committedStates.length > 600) S.committedStates.shift();
          if (S.recordedTrace) {
            S.recordedTrace.ticks.push({
              t: S.tick,
              ftu,
              inputs: tickInputs,
              discs,
              bodies,
              projectiles
            });
          }
        }
        S.pendingInputs = extractInputs(state, rawInputs, arg2);
        S.pendingFtu = ftu;
        S.pendingFromTick = S.tick;
        S.lastStepFig = curFig;
      } catch {
      }
    }
    if (typeof exportFunction === "function") {
      exportFunction(onStepHook, pageWin, { defineAs: "__bonkLiveDriftLocalHook" });
    } else {
      pageWin.__bonkLiveDriftLocalHook = onStepHook;
    }
    if (!Array.isArray(pageWin.bonkCodeInjectors)) pageWin.bonkCodeInjectors = [];
    const injectors = pageWin.bonkCodeInjectors;
    function localDriftInjector(code) {
      if (typeof code !== "string" || code.includes("__bonkLiveDriftLocalHook")) return code;
      try {
        const fm = code.match(/\[[A-Za-z0-9$_]{3}\[[0-9]{1,3}\] \- 30\]/);
        if (fm) {
          const figVar = fm[0].split(" ")[0].slice(1);
          const first = code.indexOf(figVar + "++;");
          if (first !== -1) {
            code = code.slice(0, first) + figVar + "++;window.__bonkFig=" + figVar + ";" + code.slice(first + figVar.length + 3);
          }
        }
      } catch {
      }
      const hookSnippet = "{try{if(window.__bonkLiveDriftLocalHook)window.__bonkLiveDriftLocalHook(arguments[0],arguments[1],arguments[2],arguments[4]);}catch(e){}}";
      const sm = code.match(/[A-Za-z]\[[A-Za-z0-9$_]{3}(\[[0-9]{1,3}\]){2}\]={discs/);
      if (sm) {
        code = code.replace(sm[0], hookSnippet + sm[0]);
        S.hookInstalled = true;
      }
      const fmMatch = code.match(/=\[\];if\(\![A-Za-z0-9$_]\[[A-Za-z0-9$_]{3}\[[0-9]{1,3}\]\[[0-9]{1,3}\]\]\)\{/);
      if (fmMatch) {
        const parts = fmMatch[0].split(";");
        code = code.replace(fmMatch[0], parts[0] + ";" + hookSnippet + parts[1]);
        S.hookInstalled = true;
      }
      return code;
    }
    if (typeof exportFunction === "function") {
      injectors.push(exportFunction(localDriftInjector, pageWin));
    } else {
      injectors.push(localDriftInjector);
    }
    function installStandaloneBootstrap() {
      const head = pageDoc.head;
      if (!head || head.__bonkDriftLocalAppendHook) return;
      head.__bonkDriftLocalAppendHook = true;
      const origAppend = head.appendChild.bind(head);
      head.appendChild = function(node) {
        const script = node;
        if (!script || script.tagName !== "SCRIPT" || typeof script.src !== "string" || !script.src.includes("alpha2s.js") || script.__bonkDriftLocalIntercepted) {
          return origAppend(node);
        }
        script.__bonkDriftLocalIntercepted = true;
        const url = script.src + "?";
        script.removeAttribute("src");
        void (async () => {
          try {
            const resp = await pageWin.fetch(url, { credentials: "same-origin" });
            let code = await resp.text();
            for (const inj of pageWin.bonkCodeInjectors || []) {
              if (typeof inj === "function") code = inj(code);
            }
            script.textContent = code;
            script.dispatchEvent(new Event("load"));
            origAppend(node);
          } catch {
            script.src = url;
            origAppend(node);
          }
        })();
        return node;
      };
    }
    if (pageDoc.head) installStandaloneBootstrap();
    else {
      new MutationObserver((_, obs) => {
        if (!pageDoc.head) return;
        obs.disconnect();
        installStandaloneBootstrap();
      }).observe(pageDoc, { childList: true, subtree: true });
    }
    let hudEl = null;
    let statusEl = null;
    let mapEl = null;
    let errEl = null;
    let diagEl = null;
    let overlayCanvas = null;
    let overlayCtx = null;
    let cachedTarget = null;
    let cachedRect = null;
    let rectCheckedAt = 0;
    let lastDrawKey = "";
    function refreshGameCanvasAndRect(now, force) {
      if (!cachedTarget || !cachedTarget.isConnected) {
        const canvases = pageDoc.querySelectorAll("canvas");
        let best = null;
        let bestArea = 0;
        for (let i = 0; i < canvases.length; i++) {
          const c = canvases[i];
          if (!c || c === overlayCanvas) continue;
          const r = c.getBoundingClientRect();
          const area = r.width * r.height;
          if (area > bestArea && r.width >= 200 && r.height >= 150) {
            bestArea = area;
            best = c;
            cachedRect = { left: r.left, top: r.top, width: r.width, height: r.height };
            rectCheckedAt = now;
          }
        }
        cachedTarget = best;
        if (best && typeof ResizeObserver === "function") {
          new ResizeObserver(() => {
            rectCheckedAt = 0;
          }).observe(best);
        }
      }
      if (!cachedTarget) return null;
      if (force || !cachedRect || now - rectCheckedAt >= 250) {
        const r = cachedTarget.getBoundingClientRect();
        cachedRect = { left: r.left, top: r.top, width: r.width, height: r.height };
        rectCheckedAt = now;
      }
      return cachedRect;
    }
    function renderLoop(now) {
      if (hudEl) {
        if (statusEl) {
          const text = S.waitingForRoundStart ? "WAITING FOR NEXT ROUND" : S.roundActive ? `LOCKED 0ms (t=${S.tick})` : S.lastErrorMsg ? `ERR: ${S.lastErrorMsg}` : "WAITING FOR MATCH";
          if (statusEl.textContent !== text) {
            statusEl.textContent = text;
            statusEl.style.color = S.waitingForRoundStart ? "#fbbf24" : S.roundActive ? "#4ade80" : S.lastErrorMsg ? "#f87171" : "#94a3b8";
          }
        }
        if (errEl) {
          const text = `maxErr: ${S.worstMaxError.toExponential(2)}`;
          if (errEl.textContent !== text) {
            errEl.textContent = text;
            errEl.style.color = S.worstMaxError <= 1e-9 ? "#4ade80" : S.worstMaxError <= 1e-5 ? "#fbbf24" : "#f87171";
          }
        }
        if (diagEl && diagEl.textContent !== S.lastDiagnosis) {
          diagEl.textContent = S.lastDiagnosis;
          diagEl.style.display = S.lastDiagnosis ? "block" : "none";
        }
        if (mapEl && mapEl.textContent !== S.mapStatus) {
          mapEl.textContent = S.mapStatus;
          mapEl.style.color = S.mapStatus.startsWith("Map ERR") ? "#f87171" : "#38bdf8";
        }
      }
      if (overlayCanvas && overlayCtx) {
        if (!S.overlayEnabled || !S.roundActive || !S.localState) {
          if (overlayCanvas.style.display !== "none") overlayCanvas.style.display = "none";
          lastDrawKey = "";
        } else {
          const rect = refreshGameCanvasAndRect(now, lastDrawKey === "");
          if (!rect) {
            if (overlayCanvas.style.display !== "none") overlayCanvas.style.display = "none";
            lastDrawKey = "";
          } else {
            const drawKey = `${S.roundSeq}:${S.tick}:${S.showStaticMap ? 1 : 0}:${rect.left}:${rect.top}:${rect.width}:${rect.height}`;
            if (drawKey !== lastDrawKey) {
              lastDrawKey = drawKey;
              const dpr = pageWin.devicePixelRatio || 1;
              const pxW = Math.max(1, Math.round(rect.width * dpr));
              const pxH = Math.max(1, Math.round(rect.height * dpr));
              if (overlayCanvas.width !== pxW || overlayCanvas.height !== pxH) {
                overlayCanvas.width = pxW;
                overlayCanvas.height = pxH;
              }
              overlayCanvas.style.display = "block";
              overlayCanvas.style.left = `${rect.left}px`;
              overlayCanvas.style.top = `${rect.top}px`;
              overlayCanvas.style.width = `${rect.width}px`;
              overlayCanvas.style.height = `${rect.height}px`;
              const ctx = overlayCtx;
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              ctx.clearRect(0, 0, rect.width, rect.height);
              const scaleRatio = Math.min(rect.width / 730, rect.height / 500);
              const originX = (rect.width - 730 * scaleRatio) / 2;
              const originY = (rect.height - 500 * scaleRatio) / 2;
              const worldScale = S.ppm * scaleRatio;
              const toSx = (wx) => originX + wx * worldScale;
              const toSy = (wy) => originY + wy * worldScale;
              const st = S.localState;
              const bonk = S.bonkFrame;
              if (st.physics) {
                for (let id = 0; id < st.physics.bodies.length; id++) {
                  const b = st.physics.bodies[id];
                  if (!b) continue;
                  const isDynamic = b.s.type === "d" || b.s.type === "k";
                  if (!isDynamic && !S.showStaticMap) continue;
                  const strokeColor = isDynamic ? "#f59e0b" : "#38bdf8";
                  for (const fxId of b.fx) {
                    const fx = st.physics.fixtures[fxId];
                    const sh = fx ? st.physics.shapes[fx.sh] : void 0;
                    if (!sh) continue;
                    ctx.save();
                    ctx.translate(toSx(b.p[0]), toSy(b.p[1]));
                    ctx.rotate(b.a);
                    ctx.strokeStyle = fx?.d ? "#ef4444" : strokeColor;
                    ctx.lineWidth = isDynamic ? 2 : 1.4;
                    ctx.setLineDash([5, 3]);
                    if (sh.type === "bx") {
                      ctx.translate(sh.c[0] * worldScale, sh.c[1] * worldScale);
                      ctx.rotate(sh.a);
                      ctx.strokeRect(
                        -sh.w * worldScale / 2,
                        -sh.h * worldScale / 2,
                        sh.w * worldScale,
                        sh.h * worldScale
                      );
                    } else if (sh.type === "ci") {
                      ctx.translate(sh.c[0] * worldScale, sh.c[1] * worldScale);
                      ctx.beginPath();
                      ctx.arc(0, 0, sh.r * worldScale, 0, Math.PI * 2);
                      ctx.stroke();
                    } else if (sh.type === "po" && sh.v.length >= 3) {
                      ctx.beginPath();
                      ctx.moveTo(sh.v[0][0] * worldScale, sh.v[0][1] * worldScale);
                      for (let k = 1; k < sh.v.length; k++) {
                        ctx.lineTo(sh.v[k][0] * worldScale, sh.v[k][1] * worldScale);
                      }
                      ctx.closePath();
                      ctx.stroke();
                    }
                    ctx.restore();
                  }
                }
              }
              for (let i = 0; i < st.discs.length; i++) {
                const ld = st.discs[i];
                if (!ld) continue;
                const sx = toSx(ld.x);
                const sy = toSy(ld.y);
                const r = (ld.radius || 1) * worldScale;
                ctx.save();
                ctx.translate(sx, sy);
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.strokeStyle = "#f59e0b";
                ctx.lineWidth = 2.4;
                ctx.setLineDash([5, 3]);
                ctx.stroke();
                ctx.setLineDash([]);
                if (ld.heavy) {
                  ctx.beginPath();
                  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
                  ctx.strokeStyle = "#fbbf24";
                  ctx.lineWidth = 1.6;
                  ctx.stroke();
                }
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(Math.cos(ld.angle) * r, Math.sin(ld.angle) * r);
                ctx.strokeStyle = "#f59e0b";
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.fillStyle = "#fbbf24";
                ctx.font = "bold 11px ui-monospace,monospace";
                ctx.fillText(`L:P${ld.id}`, r + 4, -r + 4);
                ctx.restore();
                const bd = bonk?.discs.find((d) => d && d.id === ld.id);
                if (bd && Math.hypot(ld.x - bd.x, ld.y - bd.y) > 1e-3) {
                  ctx.save();
                  ctx.strokeStyle = "#f43f5e";
                  ctx.lineWidth = 2;
                  ctx.beginPath();
                  ctx.moveTo(toSx(bd.x), toSy(bd.y));
                  ctx.lineTo(sx, sy);
                  ctx.stroke();
                  ctx.restore();
                }
              }
              for (const lp of st.projectiles ?? []) {
                if (!lp) continue;
                ctx.save();
                ctx.translate(toSx(lp.x), toSy(lp.y));
                ctx.rotate(lp.a);
                ctx.strokeStyle = "#f59e0b";
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.moveTo(-9, 0);
                ctx.lineTo(9, 0);
                ctx.lineTo(4, -4);
                ctx.moveTo(9, 0);
                ctx.lineTo(4, 4);
                ctx.stroke();
                ctx.restore();
              }
              const ball = st.football?.ball;
              if (ball) {
                ctx.save();
                ctx.beginPath();
                ctx.arc(toSx(ball.x), toSy(ball.y), 0.7 * worldScale, 0, Math.PI * 2);
                ctx.strokeStyle = "#f59e0b";
                ctx.lineWidth = 2.4;
                ctx.setLineDash([4, 3]);
                ctx.stroke();
                ctx.restore();
              }
            }
          }
        }
      }
      pageWin.requestAnimationFrame(renderLoop);
    }
    function downloadTrace() {
      if (!S.recordedTrace) return;
      const blob = new Blob([JSON.stringify(S.recordedTrace, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = pageDoc.createElement("a");
      a.href = url;
      a.download = "bonk-live-drift-local-trace.json";
      (pageDoc.body || pageDoc.documentElement).appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        a.remove();
      }, 1e3);
    }
    function mountUi() {
      if (hudEl || !pageDoc.body) return;
      if (pageWin === pageWin.top && pageDoc.getElementById("maingameframe")) return;
      overlayCanvas = pageDoc.createElement("canvas");
      overlayCanvas.id = "__bldl_overlay_canvas";
      overlayCanvas.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;z-index:999990;display:none;";
      pageDoc.body.appendChild(overlayCanvas);
      overlayCtx = overlayCanvas.getContext("2d");
      hudEl = pageDoc.createElement("div");
      hudEl.id = "__bldl_hud";
      hudEl.style.cssText = "position:fixed;top:8px;right:8px;z-index:999999;background:rgba(15,23,42,0.92);color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px 10px;font:11px/1.4 ui-monospace,Consolas,monospace;display:flex;flex-direction:column;gap:5px;min-width:220px;";
      hudEl.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;font-weight:700"><span>Local Engine (0ms)</span><span id="__bldl_err">maxErr: 0</span></div><div id="__bldl_status" style="color:#94a3b8">WAITING FOR MATCH</div><div id="__bldl_map" style="color:#38bdf8;font-size:10px">Map: -</div><div id="__bldl_diag" style="display:none;color:#fbbf24;word-break:break-word"></div><div style="display:flex;gap:4px;flex-wrap:wrap"><button id="__bldl_overlay" style="cursor:pointer;background:#1e293b;color:#fbbf24;border:1px solid #475569;border-radius:4px;padding:2px 6px">Overlay: ON</button><button id="__bldl_mapbtn" style="cursor:pointer;background:#1e293b;color:#38bdf8;border:1px solid #475569;border-radius:4px;padding:2px 6px">Map: OFF</button><button id="__bldl_dl" style="cursor:pointer;background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:4px;padding:2px 6px">Trace JSON</button></div>';
      pageDoc.body.appendChild(hudEl);
      statusEl = hudEl.querySelector("#__bldl_status");
      mapEl = hudEl.querySelector("#__bldl_map");
      errEl = hudEl.querySelector("#__bldl_err");
      diagEl = hudEl.querySelector("#__bldl_diag");
      const overlayBtn = hudEl.querySelector("#__bldl_overlay");
      overlayBtn.addEventListener("click", () => {
        S.overlayEnabled = !S.overlayEnabled;
        lastDrawKey = "";
        overlayBtn.textContent = S.overlayEnabled ? "Overlay: ON" : "Overlay: OFF";
      });
      const mapBtn = hudEl.querySelector("#__bldl_mapbtn");
      mapBtn.addEventListener("click", () => {
        S.showStaticMap = !S.showStaticMap;
        lastDrawKey = "";
        mapBtn.textContent = S.showStaticMap ? "Map: ON" : "Map: OFF";
      });
      pageWin.addEventListener("resize", () => {
        rectCheckedAt = 0;
      });
      hudEl.querySelector("#__bldl_dl").addEventListener("click", downloadTrace);
      pageWin.requestAnimationFrame(renderLoop);
    }
    if (pageDoc.body) mountUi();
    else pageDoc.addEventListener("DOMContentLoaded", mountUi, { once: true });
    pageWin[API_KEY] = { state: S, downloadTrace };
  })();
})();
