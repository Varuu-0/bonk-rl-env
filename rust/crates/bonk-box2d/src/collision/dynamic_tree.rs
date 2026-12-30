//! Arena-indexed `b2DynamicTree` and `b2DynamicTreeBroadPhase`.

use crate::collision::aabb::{RayCastInput, AABB};
use crate::math::{dot_vv, Vec2};
use crate::settings::{AABB_EXTENSION, AABB_MULTIPLIER, NULL_IDX};

#[derive(Clone, Copy, Debug)]
struct TreeNode {
    aabb: AABB,
    user_data: u32,
    body_id: u32,
    parent: u32,
    child1: u32,
    child2: u32,
    all_static: bool,
}

impl Default for TreeNode {
    fn default() -> Self {
        Self {
            aabb: AABB::default(),
            user_data: NULL_IDX,
            body_id: NULL_IDX,
            parent: NULL_IDX,
            child1: NULL_IDX,
            child2: NULL_IDX,
            all_static: false,
        }
    }
}

impl TreeNode {
    #[inline]
    fn is_leaf(&self) -> bool {
        self.child1 == NULL_IDX
    }
}

#[derive(Clone, Debug)]
pub struct DynamicTree {
    root: u32,
    nodes: Vec<TreeNode>,
    free_list: u32,
    insertion_count: usize,
}

impl Default for DynamicTree {
    fn default() -> Self {
        Self::new()
    }
}

impl DynamicTree {
    pub fn new() -> Self {
        Self {
            root: NULL_IDX,
            nodes: Vec::with_capacity(64),
            free_list: NULL_IDX,
            insertion_count: 0,
        }
    }

    pub fn clear(&mut self) {
        self.root = NULL_IDX;
        self.nodes.clear();
        self.free_list = NULL_IDX;
        self.insertion_count = 0;
    }

    #[inline]
    fn allocate_node_init(&mut self, node_val: TreeNode) -> u32 {
        if self.free_list != NULL_IDX {
            let node = self.free_list;
            self.free_list = self.nodes[node as usize].parent;
            self.nodes[node as usize] = node_val;
            return node;
        }
        let id = self.nodes.len() as u32;
        self.nodes.push(node_val);
        id
    }

    #[inline]
    fn free_node(&mut self, node: u32) {
        self.nodes[node as usize].parent = self.free_list;
        self.nodes[node as usize].user_data = NULL_IDX;
        self.free_list = node;
    }

    pub fn create_proxy(&mut self, aabb: &AABB, user_data: u32) -> u32 {
        self.create_proxy_with_body(aabb, user_data, NULL_IDX, false)
    }

    pub fn create_proxy_with_body(
        &mut self,
        aabb: &AABB,
        user_data: u32,
        body_id: u32,
        is_static: bool,
    ) -> u32 {
        let lb = Vec2::new(aabb.lower_bound.x - AABB_EXTENSION, aabb.lower_bound.y - AABB_EXTENSION);
        let ub = Vec2::new(aabb.upper_bound.x + AABB_EXTENSION, aabb.upper_bound.y + AABB_EXTENSION);
        let proxy = self.allocate_node_init(TreeNode {
            aabb: AABB::new(lb, ub),
            user_data,
            body_id,
            parent: NULL_IDX,
            child1: NULL_IDX,
            child2: NULL_IDX,
            all_static: is_static,
        });
        self.insert_leaf(proxy);
        proxy
    }

    pub fn destroy_proxy(&mut self, proxy: u32) {
        self.remove_leaf(proxy);
        self.free_node(proxy);
    }

    pub fn move_proxy(&mut self, proxy: u32, aabb: &AABB, displacement: Vec2) -> bool {
        if self.nodes[proxy as usize].aabb.contains(aabb) {
            return false;
        }
        self.remove_leaf(proxy);
        // Match Box2DWeb 2.1alpha `b2DynamicTree.MoveProxy` (`box2d.ts:1517-1522`):
        // expands the fat AABB symmetrically on both sides by `extendX`/`extendY`.
        let extend_x = AABB_EXTENSION + AABB_MULTIPLIER * displacement.x.abs();
        let extend_y = AABB_EXTENSION + AABB_MULTIPLIER * displacement.y.abs();
        let lb = Vec2::new(aabb.lower_bound.x - extend_x, aabb.lower_bound.y - extend_y);
        let ub = Vec2::new(aabb.upper_bound.x + extend_x, aabb.upper_bound.y + extend_y);
        let n = &mut self.nodes[proxy as usize];
        n.aabb = AABB::new(lb, ub);
        self.insert_leaf(proxy);
        true
    }

    #[inline]
    pub fn get_fat_aabb(&self, proxy: u32) -> AABB {
        self.nodes[proxy as usize].aabb
    }

    #[inline]
    pub fn get_user_data(&self, proxy: u32) -> u32 {
        self.nodes[proxy as usize].user_data
    }

    #[inline]
    pub fn get_body_id(&self, proxy: u32) -> u32 {
        self.nodes[proxy as usize].body_id
    }

    #[inline]
    pub fn is_all_static(&self, proxy: u32) -> bool {
        self.nodes[proxy as usize].all_static
    }

    fn insert_leaf(&mut self, leaf: u32) {
        self.insertion_count += 1;
        if self.root == NULL_IDX {
            self.root = leaf;
            self.nodes[leaf as usize].parent = NULL_IDX;
            return;
        }

        let (leaf_body, leaf_static, leaf_aabb) = {
            let l = &self.nodes[leaf as usize];
            (l.body_id, l.all_static, l.aabb)
        };
        let leaf_sx = leaf_aabb.lower_bound.x + leaf_aabb.upper_bound.x;
        let leaf_sy = leaf_aabb.lower_bound.y + leaf_aabb.upper_bound.y;
        let mut sibling = self.root;
        if !self.nodes[sibling as usize].is_leaf() {
            loop {
                let s = &self.nodes[sibling as usize];
                let child1 = s.child1;
                let child2 = s.child2;
                let c1 = &self.nodes[child1 as usize].aabb;
                let c2 = &self.nodes[child2 as usize].aabb;
                // Dividing by 2.0 is exact in IEEE-754 binary FP, so it cancels in norm1 < norm2.
                let norm1 = ((c1.lower_bound.x + c1.upper_bound.x) - leaf_sx).abs()
                    + ((c1.lower_bound.y + c1.upper_bound.y) - leaf_sy).abs();
                let norm2 = ((c2.lower_bound.x + c2.upper_bound.x) - leaf_sx).abs()
                    + ((c2.lower_bound.y + c2.upper_bound.y) - leaf_sy).abs();
                let next = if norm1 < norm2 { child1 } else { child2 };
                sibling = next;
                if self.nodes[sibling as usize].is_leaf() {
                    break;
                }
            }
        }

        let (parent, sibling_body, sibling_static, sibling_aabb) = {
            let s = &self.nodes[sibling as usize];
            (s.parent, s.body_id, s.all_static, s.aabb)
        };
        let mut node2_aabb = AABB::default();
        node2_aabb.combine(&leaf_aabb, &sibling_aabb);
        let node2 = self.allocate_node_init(TreeNode {
            aabb: node2_aabb,
            user_data: NULL_IDX,
            body_id: if leaf_body != NULL_IDX && sibling_body == leaf_body {
                leaf_body
            } else {
                NULL_IDX
            },
            parent,
            child1: sibling,
            child2: leaf,
            all_static: leaf_static && sibling_static,
        });
        self.nodes[sibling as usize].parent = node2;
        self.nodes[leaf as usize].parent = node2;

        if parent != NULL_IDX {
            if self.nodes[parent as usize].child1 == sibling {
                self.nodes[parent as usize].child1 = node2;
            } else {
                self.nodes[parent as usize].child2 = node2;
            }

            let mut cur = parent;
            let mut need_aabb = true;
            while cur != NULL_IDX {
                let mut changed = false;
                let cur_body = self.nodes[cur as usize].body_id;
                if cur_body != NULL_IDX && cur_body != leaf_body {
                    self.nodes[cur as usize].body_id = NULL_IDX;
                    changed = true;
                }
                if !leaf_static && self.nodes[cur as usize].all_static {
                    self.nodes[cur as usize].all_static = false;
                    changed = true;
                }
                if need_aabb {
                    if self.nodes[cur as usize].aabb.contains(&node2_aabb) {
                        need_aabb = false;
                    } else {
                        let c1 = self.nodes[cur as usize].child1;
                        let c2 = self.nodes[cur as usize].child2;
                        let a1 = self.nodes[c1 as usize].aabb;
                        let a2 = self.nodes[c2 as usize].aabb;
                        let cn = &mut self.nodes[cur as usize];
                        cn.aabb.combine(&a1, &a2);
                        node2_aabb = cn.aabb;
                        changed = true;
                    }
                }
                if !need_aabb && !changed {
                    break;
                }
                cur = self.nodes[cur as usize].parent;
            }
        } else {
            self.root = node2;
        }
    }

    fn remove_leaf(&mut self, leaf: u32) {
        if leaf == self.root {
            self.root = NULL_IDX;
            return;
        }
        let node2 = self.nodes[leaf as usize].parent;
        let node1 = self.nodes[node2 as usize].parent;
        let sibling = if self.nodes[node2 as usize].child1 == leaf {
            self.nodes[node2 as usize].child2
        } else {
            self.nodes[node2 as usize].child1
        };

        if node1 != NULL_IDX {
            if self.nodes[node1 as usize].child1 == node2 {
                self.nodes[node1 as usize].child1 = sibling;
            } else {
                self.nodes[node1 as usize].child2 = sibling;
            }
            self.nodes[sibling as usize].parent = node1;
            self.free_node(node2);

            let mut cur = node1;
            while cur != NULL_IDX {
                let old_aabb = self.nodes[cur as usize].aabb;
                let c1 = self.nodes[cur as usize].child1;
                let c2 = self.nodes[cur as usize].child2;
                let a1 = self.nodes[c1 as usize].aabb;
                let a2 = self.nodes[c2 as usize].aabb;
                let cn = &mut self.nodes[cur as usize];
                cn.aabb.combine(&a1, &a2);
                if old_aabb.contains(&cn.aabb) {
                    break;
                }
                cur = self.nodes[cur as usize].parent;
            }
        } else {
            self.root = sibling;
            self.nodes[sibling as usize].parent = NULL_IDX;
            self.free_node(node2);
        }
    }

    pub fn query<F: FnMut(u32) -> bool>(&self, aabb: &AABB, callback: F) {
        self.query_filtered(aabb, NULL_IDX, false, callback);
    }

    pub fn query_filtered<F: FnMut(u32) -> bool>(
        &self,
        aabb: &AABB,
        exclude_body: u32,
        exclude_static: bool,
        mut callback: F,
    ) {
        if self.root == NULL_IDX {
            return;
        }
        let mut stack = [0u32; 128];
        let mut sp = 0usize;
        stack[sp] = self.root;
        sp += 1;
        while sp > 0 {
            sp -= 1;
            let node_id = stack[sp];
            let node = &self.nodes[node_id as usize];
            if (exclude_body != NULL_IDX && node.body_id == exclude_body)
                || (exclude_static && node.all_static)
            {
                continue;
            }
            if node.aabb.test_overlap(aabb) {
                if node.is_leaf() {
                    if !callback(node.user_data) {
                        return;
                    }
                } else {
                    if sp + 2 <= stack.len() {
                        stack[sp] = node.child1;
                        stack[sp + 1] = node.child2;
                        sp += 2;
                    }
                }
            }
        }
    }

    pub fn ray_cast<F: FnMut(&RayCastInput, u32) -> f64>(&self, input: &RayCastInput, mut callback: F) {
        if self.root == NULL_IDX {
            return;
        }
        let p1 = input.p1;
        let p2 = input.p2;
        let mut rx = p2.x - p1.x;
        let mut ry = p2.y - p1.y;
        let r_len = (rx * rx + ry * ry).sqrt();
        if r_len >= f64::MIN_POSITIVE {
            rx /= r_len;
            ry /= r_len;
        }
        let vx = -ry;
        let vy = rx;
        let abs_vx = vx.abs();
        let abs_vy = vy.abs();
        let mut max_fraction = input.max_fraction;

        let mut segment_aabb = AABB::new(
            Vec2::new(
                p1.x.min(p1.x + max_fraction * (p2.x - p1.x)),
                p1.y.min(p1.y + max_fraction * (p2.y - p1.y)),
            ),
            Vec2::new(
                p1.x.max(p1.x + max_fraction * (p2.x - p1.x)),
                p1.y.max(p1.y + max_fraction * (p2.y - p1.y)),
            ),
        );

        let mut stack = [0u32; 128];
        let mut sp = 0usize;
        stack[sp] = self.root;
        sp += 1;
        while sp > 0 {
            sp -= 1;
            let node_id = stack[sp];
            let node = &self.nodes[node_id as usize];
            if !node.aabb.test_overlap(&segment_aabb) {
                continue;
            }
            let c = node.aabb.get_center();
            let h = node.aabb.get_extents();
            let separation = (dot_vv(Vec2::new(vx, vy), Vec2::new(c.x - p1.x, c.y - p1.y))).abs()
                - (abs_vx * h.x + abs_vy * h.y);
            if separation > 0.0 {
                continue;
            }
            if node.is_leaf() {
                let sub_input = RayCastInput {
                    p1,
                    p2,
                    max_fraction,
                };
                let value = callback(&sub_input, node.user_data);
                if value == 0.0 {
                    return;
                }
                if value > 0.0 {
                    max_fraction = value;
                    let tx = p1.x + max_fraction * (p2.x - p1.x);
                    let ty = p1.y + max_fraction * (p2.y - p1.y);
                    segment_aabb = AABB::new(
                        Vec2::new(p1.x.min(tx), p1.y.min(ty)),
                        Vec2::new(p1.x.max(tx), p1.y.max(ty)),
                    );
                }
            } else if sp + 2 <= stack.len() {
                stack[sp] = node.child1;
                stack[sp + 1] = node.child2;
                sp += 2;
            }
        }
    }
}

#[derive(Clone, Debug)]
pub struct DynamicTreeBroadPhase {
    tree: DynamicTree,
    proxy_count: usize,
    move_buffer: Vec<u32>,
    pair_buffer: Vec<(u32, u32)>,
    leaf_proxies: Vec<u32>,
    other_leaves: Vec<(AABB, u32)>,
}

impl Default for DynamicTreeBroadPhase {
    fn default() -> Self {
        Self::new()
    }
}

impl DynamicTreeBroadPhase {
    pub fn new() -> Self {
        Self {
            tree: DynamicTree::new(),
            proxy_count: 0,
            move_buffer: Vec::with_capacity(32),
            pair_buffer: Vec::with_capacity(64),
            leaf_proxies: Vec::with_capacity(64),
            other_leaves: Vec::with_capacity(32),
        }
    }

    pub fn clear(&mut self) {
        self.tree.clear();
        self.proxy_count = 0;
        self.move_buffer.clear();
        self.pair_buffer.clear();
        self.leaf_proxies.clear();
        self.other_leaves.clear();
    }

    pub fn create_proxy(&mut self, aabb: &AABB, user_data: u32) -> u32 {
        self.create_proxy_with_body(aabb, user_data, NULL_IDX, false)
    }

    pub fn create_proxy_with_body(
        &mut self,
        aabb: &AABB,
        user_data: u32,
        body_id: u32,
        is_static: bool,
    ) -> u32 {
        let proxy = self.tree.create_proxy_with_body(aabb, user_data, body_id, is_static);
        self.proxy_count += 1;
        self.move_buffer.push(proxy);
        self.leaf_proxies.push(proxy);
        proxy
    }

    /// Inserts a proxy into the tree without queuing it in `move_buffer`
    /// (for trailing static fixtures that can never initiate a new contact).
    pub fn create_proxy_no_move(&mut self, aabb: &AABB, user_data: u32) -> u32 {
        self.create_proxy_no_move_with_body(aabb, user_data, NULL_IDX, false)
    }

    pub fn create_proxy_no_move_with_body(
        &mut self,
        aabb: &AABB,
        user_data: u32,
        body_id: u32,
        is_static: bool,
    ) -> u32 {
        let proxy = self.tree.create_proxy_with_body(aabb, user_data, body_id, is_static);
        self.proxy_count += 1;
        self.leaf_proxies.push(proxy);
        proxy
    }

    pub fn destroy_proxy(&mut self, proxy: u32) {
        self.move_buffer.retain(|&p| p != proxy);
        self.leaf_proxies.retain(|&p| p != proxy);
        self.proxy_count -= 1;
        self.tree.destroy_proxy(proxy);
    }

    pub fn move_proxy(&mut self, proxy: u32, aabb: &AABB, displacement: Vec2) {
        if self.tree.move_proxy(proxy, aabb, displacement) {
            self.move_buffer.push(proxy);
        }
    }

    #[inline]
    pub fn test_overlap(&self, proxy_a: u32, proxy_b: u32) -> bool {
        let aabb_a = self.tree.get_fat_aabb(proxy_a);
        let aabb_b = self.tree.get_fat_aabb(proxy_b);
        aabb_a.test_overlap(&aabb_b)
    }

    #[inline]
    pub fn get_fat_aabb(&self, proxy: u32) -> AABB {
        self.tree.get_fat_aabb(proxy)
    }

    #[inline]
    pub fn get_user_data(&self, proxy: u32) -> u32 {
        self.tree.get_user_data(proxy)
    }

    #[inline]
    pub fn get_proxy_count(&self) -> usize {
        self.proxy_count
    }

    pub fn query<F: FnMut(u32) -> bool>(&self, aabb: &AABB, callback: F) {
        self.tree.query(aabb, callback);
    }

    pub fn ray_cast<F: FnMut(&RayCastInput, u32) -> f64>(&self, input: &RayCastInput, callback: F) {
        self.tree.ray_cast(input, callback);
    }

    /// Collects new overlapping pairs directly into `out` (with consecutive duplicates
    /// preserved for the caller to skip) to avoid double-buffering in `World::find_new_contacts`.
    pub fn update_pairs_into(&mut self, out: &mut Vec<(u32, u32)>) {
        out.clear();

        // Bit-exact fast path when one multi-fixture body dominates `move_buffer`:
        // collect the few leaves belonging to other bodies in a flat L1 slice.
        // For each fixture on the dominant body:
        //   - 0 overlaps -> skip DFS completely
        //   - 1 overlap  -> emit `(a, hit)` directly (order is mathematically unique)
        //   - 2+ overlaps -> fall through to `tree.query_filtered` for exact DFS order
        let mut dom_body = NULL_IDX;
        let mut dom_use_flat = false;
        if self.move_buffer.len() >= 16 {
            // Boyer-Moore majority vote finds the dominant body in O(M) with O(1) state.
            let mut cand = NULL_IDX;
            let mut votes = 0usize;
            for &qp in &self.move_buffer {
                let bid = self.tree.get_body_id(qp);
                if bid == NULL_IDX {
                    continue;
                }
                if votes == 0 {
                    cand = bid;
                    votes = 1;
                } else if bid == cand {
                    votes += 1;
                } else {
                    votes -= 1;
                }
            }
            if cand != NULL_IDX {
                let mut cand_count = 0usize;
                let mut cand_static = true;
                for &qp in &self.move_buffer {
                    if self.tree.get_body_id(qp) == cand {
                        cand_count += 1;
                        if !self.tree.is_all_static(qp) {
                            cand_static = false;
                        }
                    }
                }
                if cand_count >= 16 {
                    self.other_leaves.clear();
                    let mut too_many = false;
                    for &lp in &self.leaf_proxies {
                        if self.tree.get_body_id(lp) == cand {
                            continue;
                        }
                        if cand_static && self.tree.is_all_static(lp) {
                            continue;
                        }
                        if self.other_leaves.len() >= 24 {
                            too_many = true;
                            break;
                        }
                        self.other_leaves
                            .push((self.tree.get_fat_aabb(lp), self.tree.get_user_data(lp)));
                    }
                    if !too_many {
                        dom_body = cand;
                        dom_use_flat = true;
                    }
                }
            }
        }

        for i in 0..self.move_buffer.len() {
            let query_proxy = self.move_buffer[i];
            let fat_aabb = self.tree.get_fat_aabb(query_proxy);
            let query_body = self.tree.get_body_id(query_proxy);
            let query_static = self.tree.is_all_static(query_proxy);
            let a = self.tree.get_user_data(query_proxy);
            if dom_use_flat && query_body == dom_body {
                let mut hits = 0usize;
                let mut hit_user = 0u32;
                for &(ref other_aabb, other_user) in &self.other_leaves {
                    if a != other_user && fat_aabb.test_overlap(other_aabb) {
                        hits += 1;
                        if hits == 1 {
                            hit_user = other_user;
                        } else {
                            break;
                        }
                    }
                }
                if hits == 0 {
                    continue;
                }
                if hits == 1 {
                    out.push((a, hit_user));
                    continue;
                }
            }
            self.tree.query_filtered(&fat_aabb, query_body, query_static, |proxy_user_data| {
                if a != proxy_user_data {
                    // Box2DWeb compares `b2DynamicTreeNode` objects (`proxy < queryProxy`), which is
                    // always `false` in JS (`"[object Object]" < "[object Object]"`), so `proxyA` is
                    // always `queryProxy` and `proxyB` is always `proxy` (`box2d.ts:1777-1778`).
                    out.push((a, proxy_user_data));
                }
                true
            });
        }
        self.move_buffer.clear();
    }

    /// Collects new overlapping pairs matching `b2DynamicTreeBroadPhase.prototype.UpdatePairs`.
    /// Note: Box2DWeb 2.1alpha intentionally does NOT sort `m_pairBuffer`; it preserves
    /// exact `move_buffer × tree.query` order and skips consecutive duplicates only.
    pub fn update_pairs<F: FnMut(u32, u32)>(&mut self, mut callback: F) {
        let mut buf = std::mem::take(&mut self.pair_buffer);
        self.update_pairs_into(&mut buf);
        let mut i = 0;
        while i < buf.len() {
            let (a, b) = buf[i];
            callback(a, b);
            i += 1;
            while i < buf.len() {
                if buf[i] != (a, b) {
                    break;
                }
                i += 1;
            }
        }
        self.pair_buffer = buf;
    }
}
